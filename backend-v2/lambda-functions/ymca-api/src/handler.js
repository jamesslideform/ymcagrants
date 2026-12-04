/**
 * Lambda handler for the v2 API, behind API Gateway (proxy integration on
 * /api/v2/{proxy+}). Separate from backend/ so the working /api routes are
 * never touched.
 *
 * Programs, first pass:
 *   POST /api/v2/programs              create a program; every field required
 *   GET  /api/v2/programs              all programs, newest first; ?q= searches name and funder
 *   GET  /api/v2/programs/:programId   one program, with its outcomes
 *
 * Outcomes arrive in a second pass; until then a program's outcomes are [].
 */

import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";

const PROGRAMS_TABLE = process.env.PROGRAMS_TABLE ?? "ymcagrants-v2-programs";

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

function requiredMonths(input, field) {
  const value = input[field];
  if (!Number.isInteger(value) || value < 1) {
    throw invalid(`${field} is required, as a whole number of months (1 or more).`);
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
  return {
    name: requiredText(input, "name"),
    funder: requiredText(input, "funder"),
    startDate: requiredDate(input, "startDate"),
    durationMonths: requiredMonths(input, "durationMonths"),
    amountRequested: requiredMoney(input, "amountRequested", { allowZero: false }),
    amountReceived: requiredMoney(input, "amountReceived", { allowZero: true }),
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
    durationMonths: item.durationMonths,
    amountRequested: Number(item.amountRequested).toFixed(2),
    amountReceived: Number(item.amountReceived).toFixed(2),
    createdAt: item.createdAt,
  };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

async function createProgram(event) {
  const program = {
    programId: randomUUID(),
    ...validateProgram(parseBody(event)),
    createdAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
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

  const items = [];
  let ExclusiveStartKey;
  do {
    const page = await db.send(new ScanCommand({ TableName: PROGRAMS_TABLE, ExclusiveStartKey }));
    items.push(...page.Items);
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  const programs = items
    .map(toProgram)
    .filter((p) =>
      q ? p.name.toLowerCase().includes(q) || p.funder.toLowerCase().includes(q) : true,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return list(programs);
}

async function getProgram(event, programId) {
  const { Item } = await db.send(
    new GetCommand({ TableName: PROGRAMS_TABLE, Key: { programId } }),
  );
  if (!Item) {
    throw new HttpError(404, "program_not_found", `No program with id ${programId}.`);
  }
  // Outcomes come in the second pass.
  return json(200, { ...toProgram(Item), outcomes: [] });
}

const routes = [
  { method: "POST", path: /\/v2\/programs\/?$/, handle: createProgram },
  { method: "GET", path: /\/v2\/programs\/?$/, handle: listPrograms },
  { method: "GET", path: /\/v2\/programs\/([^/]+)\/?$/, handle: getProgram },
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
