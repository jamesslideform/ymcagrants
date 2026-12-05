# ymca-api — Backend v2

**Owner: Mike.** The live API behind every page of the app: Node on AWS Lambda, DynamoDB
for programs and outcomes, S3 + CloudFront for initiative logos. It lives apart from
[`backend/`](../../../backend) (v1, `/api/grants`) so the two never touch; v1 still runs,
but nothing in the app calls it any more.

## The API

One Lambda function, `ymca-api`, routes every request under `/api/v2`. The routing table
is at the bottom of [`src/handler.js`](src/handler.js), with the full list at the top.

```
POST   /api/v2/programs                     create a program
GET    /api/v2/programs                     list all programs, newest first; ?q= searches name and funder
GET    /api/v2/programs/:programId          get a program with its associated outcomes
PUT    /api/v2/programs/:programId          edit an individual program
DELETE /api/v2/programs/:programId          delete — a program can only be deleted if it has no associated outcomes.

POST   /api/v2/outcomes                     record or create an outcome
GET    /api/v2/outcomes                     list all outcomes, newest first; ?programId= at the end of the path narrows to one program
PUT    /api/v2/outcomes/:outcomeId          edit; ?programId=<current> at the end of the path changes program association.
DELETE /api/v2/outcomes/:outcomeId          delete; ?programId=<current> is required

POST   /api/v2/images                       upload an initiative logo; returns its CloudFront URL
```

**A program:** `programId`, `name`, `funder`, `startDate`, `endDate`, `amountRequested`,
`amountReceived`, `createdAt`, and `updatedAt` once edited. Every field is required; the
end date must come after the start date.

**An outcome:** `outcomeId`, `programId`, `initiative`, `logoUrl`, `description`, `goal`,
`result`, `countyEntries: [{ county, peopleServed }]`, `peopleServed`, `createdAt`, and
`updatedAt` once edited. Every field is required, with at least one county and no county
twice. `peopleServed` is the total of `countyEntries`, worked out here — never sent.

## What the frontend assumes

- The API answers at `/api/v2`. Locally, the Vite dev server proxies `/api` to the API
  Gateway stage set in `frontend/.env.local` (`API_PROXY_TARGET`), so the browser never
  calls AWS directly and CORS doesn't come into it.
- Lists come back as `{ items, total }`; errors as `{ error: { code, message } }` with a
  meaningful HTTP status — `422` for bad input, `404` for an unknown id, `409` for a
  refused delete or a move that collided with another change.
- Money is a decimal **string** on the wire (`"48000.00"`), stored as a DynamoDB number.
  Dates are `YYYY-MM-DD`; timestamps ISO-8601.
- Deletes answer `204` with no body.
- A logo left out of an outcome edit keeps the current one; a blank one on create becomes
  the placeholder, `/brand/ymca-mark-purple.svg`.

## Status codes

Every error answers `{ error: { code, message } }`: `code` is stable and meant for code,
`message` is meant for people. The frontend branches on the HTTP **status**, so a new
`code` is safe to add but a changed status is not.

| Status | `code` | When |
| --- | --- | --- |
| `200` | — | A read or an edit succeeded; the body is the record or list |
| `201` | — | A program, outcome, or image was created; the body is the new record, or `{ logoUrl }` |
| `204` | — | A delete succeeded; no body |
| `400` | `invalid_body` | A request that needs a body arrived without one |
| `400` | `invalid_json` | The body isn't a JSON object |
| `404` | `not_found` | No route for that method and path |
| `404` | `program_not_found` | No program with that id — on read, edit, delete, or as an outcome's (target) program |
| `404` | `outcome_not_found` | No outcome with that id under the named program |
| `409` | `program_has_outcomes` | Deleting a program that still has outcomes |
| `409` | `outcome_changed` | Moving an outcome collided with another change; reload and retry |
| `413` | `image_too_large` | An uploaded image is over 2 MB |
| `422` | `validation_failed` | A field is missing or malformed; `message` names it |
| `500` | `internal_error` | Anything unexpected — the cause is in the Lambda's CloudWatch logs. Also returned for uploads while `IMAGES_BASE_URL` isn't set |

## Where the data lives

All in **us-east-1**.

| Resource | Name | Shape |
| --- | --- | --- |
| DynamoDB table | `ymcagrants-v2-programs` | partition key `programId` |
| DynamoDB table | `ymcagrants-v2-outcomes` | partition key `programId`, sort key `outcomeId` |
| S3 bucket | `ymcagrants-etn-v2-images` | private; logos under `initiatives/<uuid>.<ext>` |
| CloudFront | the images distribution | the only way to read the bucket (Origin Access Control) |

Outcomes are keyed by their program so a program's outcomes are one Query. The cost: a key
can't change in place, so moving an outcome writes it under the new program and deletes
the old copy in one transaction. Listing everything is a full-table Scan — fine at demo
size.

Uploaded logos stay in S3 when their outcome is deleted. Harmless at this scale.

## Configuration

**Lambda function `ymca-api`:** Node.js 22.x or newer, handler `src/handler.handler`,
timeout 10 seconds, with these environment variables:

```
PROGRAMS_TABLE=ymcagrants-v2-programs
OUTCOMES_TABLE=ymcagrants-v2-outcomes
IMAGES_BUCKET=ymcagrants-etn-v2-images
IMAGES_BASE_URL=https://<distribution-domain>.cloudfront.net
```

`IMAGES_BASE_URL` has no default — uploads answer 500 until it's set. Set
`DYNAMODB_ENDPOINT=http://localhost:8000` only to run against DynamoDB Local.

**Execution role permissions** (one inline policy on the function's role):

| Resource | Actions |
| --- | --- |
| `table/ymcagrants-v2-programs` | `PutItem`, `GetItem`, `Scan`, `DeleteItem` |
| `table/ymcagrants-v2-outcomes` | `PutItem`, `Query`, `Scan`, `DeleteItem` |
| `ymcagrants-etn-v2-images/initiatives/*` | `s3:PutObject` |

Moving an outcome uses a transaction, which needs no permission of its own — just the
`PutItem` and `DeleteItem` above.

**API Gateway:** the REST API's `/api/v2/{proxy+}` resource, method `ANY`, Lambda proxy
integration to `ymca-api`. It's more specific than v1's `/api/{proxy+}`, so `/api/v2/...`
always reaches this function. Redeploy the `prod` stage after any change there.

## Deploying

From this directory:

```bash
zip -r ymca-api.zip src package.json
```

Then **Lambda → ymca-api → Code → Upload from → .zip file**. Leave `node_modules` out: the
Lambda runtime already includes the AWS SDK. The zip, `node_modules`, and `.env` are all
gitignored. Code changes need no API Gateway redeploy.

## Decided, and written down

- **One function, not one per endpoint.** A routing table in `src/handler.js`; one zip,
  one role, one integration.
- **Two plain tables, not v1's single-table design.** Simpler to read and change.
- **Every field required.** Partial records don't save — the forms enforce it, and so does
  the API.
- **A program with outcomes can't be deleted.** Delete or move its outcomes first.
- **IDs come from here.** The backend generates `programId` and `outcomeId` (UUIDs); the
  frontend never invents one.
- **No point-in-time recovery.** It's a demo; a delete is final, which is why the app asks
  first.

## Privacy, in code

The tables have no place for a client name, address, date of birth, or case note, and they
should stay that way. Outcomes record counts by county — a group in a place, not a person.
If a funder asks for client-level reporting, that's a conversation with Kelly before it is
an attribute.
