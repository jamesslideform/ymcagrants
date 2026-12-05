/**
 * Lambda handler for the v2 API, behind API Gateway (proxy integration on
 * /api/v2/{proxy+}). Separate from backend/ so the working /api routes are
 * never touched.
 *
 * Programs:
 *   POST /api/v2/programs              create a program; every field required
 *   GET  /api/v2/programs              all programs, newest first; ?q= searches name and funder
 *   GET  /api/v2/programs/:programId   one program, with its outcomes
 *   PUT  /api/v2/programs/:programId   edit a program; same rules as creating one
 *   DELETE /api/v2/programs/:programId   delete a program with no outcomes, permanently
 *
 * Outcomes:
 *   POST /api/v2/outcomes              record an outcome; every field required
 *   GET  /api/v2/outcomes              all outcomes, newest first; ?programId= narrows to one program
 *   PUT  /api/v2/outcomes/:outcomeId   edit an outcome; ?programId=<current> to move it to the body's program
 *   DELETE /api/v2/outcomes/:outcomeId?programId=…   delete an outcome, permanently
 *
 * Images:
 *   POST /api/v2/images                upload an initiative logo to S3; returns its CloudFront URL
 */

import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const PROGRAMS_TABLE = process.env.PROGRAMS_TABLE ?? "ymcagrants-v2-programs";
const OUTCOMES_TABLE = process.env.OUTCOMES_TABLE ?? "ymcagrants-v2-outcomes";

/** Every initiative's logo until real logos are uploaded. */
const DEFAULT_LOGO_URL = "/brand/ymca-mark-purple.svg";

/** The private bucket logos are saved to, and the CloudFront address that serves it. */
const IMAGES_BUCKET = process.env.IMAGES_BUCKET ?? "ymcagrants-etn-v2-images";
const IMAGES_BASE_URL = (process.env.IMAGES_BASE_URL ?? "").replace(/\/+$/, "");

/** Logos only: the image types allowed, and the file extension each is saved with. */
const IMAGE_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const s3 = new S3Client({ region: process.env.AWS_REGION });

const client = new DynamoDBClient({
  region: process.env.AWS_REGION,
  // Set only when running against DynamoDB Local.
  endpoint: process.env.DYNAMODB_ENDPOINT || undefined,
});
const db = DynamoDBDocumentClient.from(client);

// ---------------------------------------------------------------------------
// HTTP helpers — the same response shapes as the v1 API.
// ---------------------------------------------------------------------------

/** Thrown inside a route to answer with the contract's error shape. */
class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function json(status, body) {
  return {
    statusCode: status,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

function errorResponse(status, code, message) {
  return json(status, { error: { code, message } });
}

function list(items) {
  return json(200, { items, total: items.length });
}

function parseBody(event) {
  if (!event.body) {
    throw new HttpError(400, "invalid_body", "Request body is required.");
  }
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString("utf8")
    : event.body;
  try {
    const parsed = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    return parsed;
  } catch {
    throw new HttpError(400, "invalid_json", "Request body must be a JSON object.");
  }
}

// ---------------------------------------------------------------------------
// Validation. Every program field is required.
// ---------------------------------------------------------------------------

function invalid(message) {
  return new HttpError(422, "validation_failed", message);
}

function requiredText(input, field) {
  const value = input[field];
  if (typeof value !== "string" || value.trim() === "") {
    throw invalid(`${field} is required.`);
  }
  return value.trim();
}

function requiredDate(input, field) {
  const value = input[field];
  const valid =
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
  if (!valid) {
    throw invalid(`${field} is required, as a date in YYYY-MM-DD format.`);
  }
  return value;
}

/**
 * Money arrives as a decimal string ("48000.00") and is stored as a number.
 * `allowZero` is for amount received, which is 0 until the award lands.
 */
function requiredMoney(input, field, { allowZero }) {
  const value = input[field];
  if (typeof value !== "string" || !/^\d+(\.\d{1,2})?$/.test(value.trim())) {
    throw invalid(`${field} is required, as a decimal string like "12000.00".`);
  }
  const amount = Number(value.trim());
  if (!allowZero && amount <= 0) {
    throw invalid(`${field} must be more than 0.`);
  }
  return amount;
}

function validateProgram(input) {
  const startDate = requiredDate(input, "startDate");
  const endDate = requiredDate(input, "endDate");
  // YYYY-MM-DD strings sort as dates, so a string comparison is enough.
  if (endDate <= startDate) {
    throw invalid("endDate must be after startDate.");
  }
  return {
    name: requiredText(input, "name"),
    funder: requiredText(input, "funder"),
    startDate,
    endDate,
    amountRequested: requiredMoney(input, "amountRequested", { allowZero: false }),
    amountReceived: requiredMoney(input, "amountReceived", { allowZero: true }),
  };
}

/**
 * At least one county, each with a positive whole number of people served, and
 * no county listed twice. The form merges repeats before sending, so a repeat
 * here means the request didn't come from the form.
 */
function requiredCountyEntries(input) {
  const entries = input.countyEntries;
  if (!Array.isArray(entries) || entries.length === 0) {
    throw invalid("countyEntries is required, with at least one county.");
  }
  const seen = new Set();
  return entries.map((entry, index) => {
    const county = typeof entry?.county === "string" ? entry.county.trim() : "";
    if (county === "") {
      throw invalid(`countyEntries[${index}].county is required.`);
    }
    if (!Number.isInteger(entry.peopleServed) || entry.peopleServed < 1) {
      throw invalid(`countyEntries[${index}].peopleServed must be a whole number of 1 or more.`);
    }
    if (seen.has(county)) {
      throw invalid(`${county} is listed more than once in countyEntries.`);
    }
    seen.add(county);
    return { county, peopleServed: entry.peopleServed };
  });
}

/** The logo is optional on the way in: a blank one becomes the placeholder. */
function logoUrlOrDefault(input) {
  const value = input.logoUrl;
  return typeof value === "string" && value.trim() !== "" ? value.trim() : DEFAULT_LOGO_URL;
}

function validateOutcome(input) {
  const countyEntries = requiredCountyEntries(input);
  return {
    programId: requiredText(input, "programId"),
    initiative: requiredText(input, "initiative"),
    logoUrl: logoUrlOrDefault(input),
    description: requiredText(input, "description"),
    goal: requiredText(input, "goal"),
    result: requiredText(input, "result"),
    countyEntries,
    // Worked out here, never sent, so it can't disagree with the county counts.
    peopleServed: countyEntries.reduce((sum, entry) => sum + entry.peopleServed, 0),
  };
}

// ---------------------------------------------------------------------------
// Item -> API shape. Money goes back out as decimal strings.
// ---------------------------------------------------------------------------

function toProgram(item) {
  return {
    programId: item.programId,
    name: item.name,
    funder: item.funder,
    startDate: item.startDate,
    endDate: item.endDate,
    amountRequested: Number(item.amountRequested).toFixed(2),
    amountReceived: Number(item.amountReceived).toFixed(2),
    createdAt: item.createdAt,
    // Only on programs that have been edited.
    updatedAt: item.updatedAt,
  };
}

function toOutcome(item) {
  return {
    outcomeId: item.outcomeId,
    programId: item.programId,
    initiative: item.initiative,
    logoUrl: item.logoUrl,
    description: item.description,
    goal: item.goal,
    result: item.result,
    countyEntries: item.countyEntries,
    peopleServed: item.peopleServed,
    createdAt: item.createdAt,
    // Only on outcomes that have been edited.
    updatedAt: item.updatedAt,
  };
}

const byNewest = (a, b) => b.createdAt.localeCompare(a.createdAt);

function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

// ---------------------------------------------------------------------------
// Data access. Full-table reads are fine at demo size.
// ---------------------------------------------------------------------------

async function scanAll(TableName) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const page = await db.send(new ScanCommand({ TableName, ExclusiveStartKey }));
    items.push(...page.Items);
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

/** One program's outcomes: they share its partition, so it's one Query. */
async function outcomesForProgram(programId) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const page = await db.send(
      new QueryCommand({
        TableName: OUTCOMES_TABLE,
        KeyConditionExpression: "programId = :programId",
        ExpressionAttributeValues: { ":programId": programId },
        ExclusiveStartKey,
      }),
    );
    items.push(...page.Items);
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

async function findProgram(programId) {
  const { Item } = await db.send(
    new GetCommand({ TableName: PROGRAMS_TABLE, Key: { programId } }),
  );
  return Item;
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

async function createProgram(event) {
  const program = {
    programId: randomUUID(),
    ...validateProgram(parseBody(event)),
    createdAt: nowIso(),
  };

  await db.send(
    new PutCommand({
      TableName: PROGRAMS_TABLE,
      Item: program,
      ConditionExpression: "attribute_not_exists(programId)",
    }),
  );

  return json(201, toProgram(program));
}

/** Every program, newest first. A full read is fine at demo size. */
async function listPrograms(event) {
  const q = event.queryStringParameters?.q?.trim().toLowerCase() ?? "";

  const programs = (await scanAll(PROGRAMS_TABLE))
    .map(toProgram)
    .filter((p) =>
      q ? p.name.toLowerCase().includes(q) || p.funder.toLowerCase().includes(q) : true,
    )
    .sort(byNewest);

  return list(programs);
}

/**
 * Edit a program. The body is the same as creating one, and every field is
 * required. createdAt is kept, so an edit doesn't move the program up the
 * newest-first lists; its outcomes stay attached, since its id doesn't change.
 */
async function updateProgram(event, programId) {
  const fields = validateProgram(parseBody(event));

  const existing = await findProgram(programId);
  if (!existing) {
    throw new HttpError(404, "program_not_found", `No program with id ${programId}.`);
  }

  const program = {
    programId,
    ...fields,
    createdAt: existing.createdAt,
    updatedAt: nowIso(),
  };

  await db.send(
    new PutCommand({
      TableName: PROGRAMS_TABLE,
      Item: program,
      // Replace only what's there; an edit never creates a program.
      ConditionExpression: "attribute_exists(programId)",
    }),
  );

  return json(200, toProgram(program));
}

/**
 * Delete a program, permanently — but only once it has no outcomes, so one
 * delete can never take a program's recorded history with it. Answers 204
 * with no body; 409 if outcomes remain.
 */
async function deleteProgram(event, programId) {
  const outcomes = await outcomesForProgram(programId);
  if (outcomes.length > 0) {
    throw new HttpError(
      409,
      "program_has_outcomes",
      "A program must have no outcomes to be deleted.",
    );
  }

  try {
    await db.send(
      new DeleteCommand({
        TableName: PROGRAMS_TABLE,
        Key: { programId },
        // Only delete what's there, so a wrong id is a 404, not a silent success.
        ConditionExpression: "attribute_exists(programId)",
      }),
    );
  } catch (err) {
    if (err?.name === "ConditionalCheckFailedException") {
      throw new HttpError(404, "program_not_found", `No program with id ${programId}.`);
    }
    throw err;
  }

  return { statusCode: 204, headers: {}, body: "" };
}

async function getProgram(event, programId) {
  const program = await findProgram(programId);
  if (!program) {
    throw new HttpError(404, "program_not_found", `No program with id ${programId}.`);
  }
  const outcomes = (await outcomesForProgram(programId)).map(toOutcome).sort(byNewest);
  return json(200, { ...toProgram(program), outcomes });
}

async function createOutcome(event) {
  const fields = validateOutcome(parseBody(event));
  if (!(await findProgram(fields.programId))) {
    throw new HttpError(404, "program_not_found", `No program with id ${fields.programId}.`);
  }

  const outcome = { outcomeId: randomUUID(), ...fields, createdAt: nowIso() };
  await db.send(
    new PutCommand({
      TableName: OUTCOMES_TABLE,
      Item: outcome,
      ConditionExpression: "attribute_not_exists(outcomeId)",
    }),
  );

  return json(201, toOutcome(outcome));
}

/**
 * Delete an outcome, permanently. Outcomes are stored under their program, so
 * the request names it: ?programId=…. Answers 204 with no body.
 *
 * The outcome's uploaded logo, if any, stays in S3 — harmless at demo size.
 */
async function deleteOutcome(event, outcomeId) {
  const programId = event.queryStringParameters?.programId?.trim();
  if (!programId) {
    throw invalid("programId is required, as a query parameter: ?programId=….");
  }

  try {
    await db.send(
      new DeleteCommand({
        TableName: OUTCOMES_TABLE,
        Key: { programId, outcomeId },
        // Only delete what's there, so a wrong id is a 404, not a silent success.
        ConditionExpression: "attribute_exists(outcomeId)",
      }),
    );
  } catch (err) {
    if (err?.name === "ConditionalCheckFailedException") {
      throw new HttpError(
        404,
        "outcome_not_found",
        `No outcome with id ${outcomeId} under program ${programId}.`,
      );
    }
    throw err;
  }

  return { statusCode: 204, headers: {}, body: "" };
}

/**
 * Edit an outcome. The body is the same as recording one; its programId is the
 * program the outcome should belong to. To move an outcome, also name its
 * current program in the query — ?programId=… — and send the new one in the
 * body. Without the query, the body's programId is taken as the current one.
 *
 * Outcomes are keyed by program, and a key can't change in place, so a move
 * writes the outcome under the new program and deletes the old copy in one
 * transaction: it ends up under exactly one program, never both or neither.
 * The outcomeId stays the same, so links to it keep working.
 *
 * The logo stays as it was unless the body sends a new logoUrl: a fresh upload,
 * or the placeholder path when the user removes the image. createdAt is kept,
 * so an edit doesn't move the outcome up the newest-first lists.
 */
async function updateOutcome(event, outcomeId) {
  const input = parseBody(event);
  const fields = validateOutcome(input);
  const currentProgramId =
    event.queryStringParameters?.programId?.trim() || fields.programId;

  // An exact-key Query: uses the Query permission the role already has.
  const { Items } = await db.send(
    new QueryCommand({
      TableName: OUTCOMES_TABLE,
      KeyConditionExpression: "programId = :programId AND outcomeId = :outcomeId",
      ExpressionAttributeValues: { ":programId": currentProgramId, ":outcomeId": outcomeId },
    }),
  );
  const existing = Items?.[0];
  if (!existing) {
    throw new HttpError(
      404,
      "outcome_not_found",
      `No outcome with id ${outcomeId} under program ${currentProgramId}.`,
    );
  }

  const isMove = fields.programId !== currentProgramId;
  if (isMove && !(await findProgram(fields.programId))) {
    throw new HttpError(404, "program_not_found", `No program with id ${fields.programId}.`);
  }

  const sentLogo = typeof input.logoUrl === "string" && input.logoUrl.trim() !== "";
  const outcome = {
    ...fields,
    outcomeId,
    logoUrl: sentLogo ? fields.logoUrl : existing.logoUrl,
    createdAt: existing.createdAt,
    updatedAt: nowIso(),
  };

  if (!isMove) {
    await db.send(
      new PutCommand({
        TableName: OUTCOMES_TABLE,
        Item: outcome,
        // Replace only what's there; an edit never creates an outcome.
        ConditionExpression: "attribute_exists(outcomeId)",
      }),
    );
    return json(200, toOutcome(outcome));
  }

  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: OUTCOMES_TABLE,
              Item: outcome,
              ConditionExpression: "attribute_not_exists(outcomeId)",
            },
          },
          {
            Delete: {
              TableName: OUTCOMES_TABLE,
              Key: { programId: currentProgramId, outcomeId },
              ConditionExpression: "attribute_exists(outcomeId)",
            },
          },
        ],
      }),
    );
  } catch (err) {
    if (err?.name === "TransactionCanceledException") {
      // Something changed between the read and the write (another tab, say).
      throw new HttpError(
        409,
        "outcome_changed",
        "The outcome changed while it was being moved. Reload and try again.",
      );
    }
    throw err;
  }

  return json(200, toOutcome(outcome));
}

/** Every outcome, newest first; ?programId= narrows it to one program. */
async function listOutcomes(event) {
  const programId = event.queryStringParameters?.programId;
  const items = programId ? await outcomesForProgram(programId) : await scanAll(OUTCOMES_TABLE);
  return list(items.map(toOutcome).sort(byNewest));
}

/**
 * Upload an initiative logo. The browser sends the file as base64 text in
 * JSON — { fileName, contentType, data } — and gets back the CloudFront URL to
 * save as the outcome's logoUrl. The bucket stays private: this function is the
 * only way in, and CloudFront the only way out.
 */
async function uploadImage(event) {
  if (IMAGES_BASE_URL === "") {
    // A missing setting, not a bad request: say so in the logs, not to the user.
    console.error("IMAGES_BASE_URL is not set on the Lambda function.");
    throw new HttpError(500, "internal_error", "Image uploads aren't configured yet.");
  }

  const input = parseBody(event);
  const extension = IMAGE_TYPES[input.contentType];
  if (!extension) {
    throw invalid("contentType must be one of: PNG, JPEG, WebP, or SVG.");
  }
  if (typeof input.data !== "string" || input.data.trim() === "") {
    throw invalid("data is required: the image, base64-encoded.");
  }

  // Accept a bare base64 string or a full "data:image/png;base64,..." URL.
  const base64 = input.data.replace(/^data:[^;]+;base64,/, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64.replace(/\s/g, ""))) {
    throw invalid("data must be base64-encoded.");
  }
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length === 0) {
    throw invalid("data is empty.");
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new HttpError(413, "image_too_large", "Images must be 2 MB or smaller.");
  }

  // A random name, so uploads never overwrite each other and can be cached forever.
  const key = `initiatives/${randomUUID()}.${extension}`;
  await s3.send(
    new PutObjectCommand({
      Bucket: IMAGES_BUCKET,
      Key: key,
      Body: bytes,
      ContentType: input.contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return json(201, { logoUrl: `${IMAGES_BASE_URL}/${key}` });
}

const routes = [
  { method: "POST", path: /\/v2\/programs\/?$/, handle: createProgram },
  { method: "GET", path: /\/v2\/programs\/?$/, handle: listPrograms },
  { method: "GET", path: /\/v2\/programs\/([^/]+)\/?$/, handle: getProgram },
  { method: "PUT", path: /\/v2\/programs\/([^/]+)\/?$/, handle: updateProgram },
  { method: "DELETE", path: /\/v2\/programs\/([^/]+)\/?$/, handle: deleteProgram },
  { method: "POST", path: /\/v2\/outcomes\/?$/, handle: createOutcome },
  { method: "GET", path: /\/v2\/outcomes\/?$/, handle: listOutcomes },
  { method: "PUT", path: /\/v2\/outcomes\/([^/]+)\/?$/, handle: updateOutcome },
  { method: "DELETE", path: /\/v2\/outcomes\/([^/]+)\/?$/, handle: deleteOutcome },
  { method: "POST", path: /\/v2\/images\/?$/, handle: uploadImage },
];

// ---------------------------------------------------------------------------
// Entry point. Accepts both REST API (v1) and HTTP API (v2) proxy events.
// ---------------------------------------------------------------------------

export async function handler(event) {
  const method = event.httpMethod ?? event.requestContext?.http?.method;
  const path = event.path ?? event.rawPath ?? "";

  let match = null;
  const route = routes.find((r) => r.method === method && (match = r.path.exec(path)));
  if (!route) {
    return errorResponse(404, "not_found", `No route for ${method} ${path}.`);
  }

  try {
    return await route.handle(event, ...match.slice(1).map(decodeURIComponent));
  } catch (err) {
    if (err instanceof HttpError) {
      return errorResponse(err.status, err.code, err.message);
    }
    console.error("Unhandled error", { method, path, err });
    return errorResponse(500, "internal_error", "Something went wrong on our side.");
  }
}
