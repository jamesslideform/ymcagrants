# Backend status and TODO

Working notes for the API. **Owner: Mike.** Updated 2026-12-05.

Companion to [`FRONTEND_TODO.md`](FRONTEND_TODO.md). The live API, its records, and its
configuration are documented in
[`backend-v2/lambda-functions/ymca-api/README.md`](backend-v2/lambda-functions/ymca-api/README.md).

---

## Status

**All ten v2 endpoints are implemented** in
`backend-v2/lambda-functions/ymca-api/src/handler.js` — a single Lambda, `ymca-api`, behind
API Gateway's `/api/v2/{proxy+}`, reading and writing two DynamoDB tables and one S3 bucket.
The original v1 backend (`backend/`, seven `/api` endpoints over one table) still runs but
nothing calls it.

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/api/v2/programs` | Every field required; `endDate` must come after `startDate` |
| `GET` | `/api/v2/programs` | Newest first; optional `q` (name/funder substring) |
| `GET` | `/api/v2/programs/:programId` | Embeds the program's `outcomes`; 404s on a missing id |
| `PUT` | `/api/v2/programs/:programId` | Same rules as create; keeps `createdAt`, adds `updatedAt` |
| `DELETE` | `/api/v2/programs/:programId` | 204; 409 while the program has outcomes |
| `POST` | `/api/v2/outcomes` | Every field required; at least one county, none twice; total worked out here |
| `GET` | `/api/v2/outcomes` | Newest first; optional `programId` |
| `PUT` | `/api/v2/outcomes/:outcomeId` | Same rules as create; `?programId=<current>` moves it to the body's program |
| `DELETE` | `/api/v2/outcomes/:outcomeId` | 204; `?programId=<current>` required |
| `POST` | `/api/v2/images` | PNG/JPEG/WebP/SVG up to 2 MB, to S3; returns the CloudFront URL |

Properties worth not losing in a later refactor:

- **No `Scan`.** Every read is a `Query` on the table or on `gsi1`.
- **Money is a decimal string on the wire**, String on the wire and number in storage.  Frontend adds up the values to the cent.
- **Partial records save.** V2 has not secondary index.

---

## Open

### Blocking a deployed frontend

Not blocking a demo run from `localhost`: the Vite dev proxy makes every request
same-origin, so CORS never comes into it.

- [ ] **CORS on v2.** The moment a deployed frontend calls API Gateway directly, the
      browser needs CORS — and v2 doesn't answer it yet. ([#10](https://github.com/jamesslideform/ymcagrants/issues/10)
      has the original write-up, against v1's `/api/grants`.)
      - **Handler:** add `Access-Control-Allow-Origin` (the deployed site's origin) to
        **every** response — successes, errors, and the `204` deletes, which skip
        `json()`. A CORS-blocked 422 reaches the browser as a network failure, not a
        validation message, hiding exactly the errors the frontend is built to show.
      - **API Gateway:** enable CORS on `/api/v2/{proxy+}` — only the v1 `/api/{proxy+}`
        resource has it — allowing `GET, POST, PUT, DELETE, OPTIONS` and the
        `Content-Type` header, then redeploy `prod`. Every JSON request and every PUT or
        DELETE sends a preflight, which today reaches the Lambda and gets its "No route
        for OPTIONS" 404.
      - **Origins:** today only `http://localhost:5173` is allowed; add the deployed
        site's.
      - Already covered: the default 4XX/5XX gateway responses carry CORS headers API-wide,
        so they apply to v2 too.

### Worth doing before anyone relies on it

- [ ] **No tests.** Neither backend has a suite; the frontend has none either. The checks
      run before each v2 deploy — run against a stand-in database, covering validation, the
      people-served total, the move transaction, and the delete guards — were throwaway
      scripts outside the repo. Pinning those rules is the highest-value start, and Node's
      built-in test runner (`node --test`) needs no new dependency.
- [ ] **Seed data.** The live tables have real-looking programs and outcomes, so today's
      demo has something to show — but nothing in the repo would fill a fresh setup. A
      small script with three or four programs (start and end dates, amounts) and outcomes
      (initiatives, counties) would.
- [x] **Deploy is manual — accepted for the demo.** The two tables, the Lambda and its
      settings, the IAM policy, the API Gateway route, the S3 bucket, and the CloudFront
      distribution were all created by hand. Nothing in the repo creates them, but the
      [v2 README](backend-v2/lambda-functions/ymca-api/README.md) documents each one, which
      covers someone else picking this up. Revisit (SAM, CDK, Terraform, or a script) if
      it's ever rebuilt or run as a second environment.
- Legacy clean-up: `backend/grants-api.zip` (v1) is still committed; the v2 zip is
  gitignored.

### Known ceilings, not defects

- [ ] **Lists are full-table Scans.** `GET /api/v2/programs` and unfiltered
      `GET /api/v2/outcomes` read every item in their table; the `?q=` search filters in
      memory afterwards. The trigger to revisit is **outcome** count: the Overview,
      Programs, and Outcomes pages each load every outcome, so their load time and
      response size grow with it.
- [ ] **Totals are added up in the frontend.** The pies, the county map, and Total Served
      are summed in the browser from those full lists. The fix, when it's needed, is
      running totals per county and per program kept by the backend as outcomes are
      written.
- [ ] **No single-outcome read.** Outcomes are keyed by their program, so the outcome
      detail and edit pages load the whole outcome list (and the program list) to find
      one. `GET /api/v2/outcomes/:outcomeId?programId=` would be a cheap addition.
- [ ] **Uploaded logos are never cleaned up.** Deleting an outcome, or replacing or
      removing its logo, leaves the old file in S3 — fractions of a cent, harmless at this
      scale. Cleaning up would need `s3:DeleteObject` on `initiatives/*`.
- [ ] **Images travel through the API as base64, 2 MB at most** — comfortably inside API
      Gateway's and Lambda's request limits. Larger files would need direct-to-S3 uploads
      with pre-signed URLs instead.
- [ ] **No pagination.** `{ items, total }` already allows adding it without breaking the
      client; `total` is honest today because every read pages through completely.

### Deferred by design

- [ ] **Auth.** None, deliberately, for the prototype.
- [ ] **A read-only database role for the MCP layer** (phase 4). Worth planning before the
      MCP work starts rather than retrofitting.

---

## Conventions this side already follows

Keep these when adding endpoints, because the frontend depends on them.

- Lists answer `{ items, total }` — never a bare array.
- Errors answer `{ error: { code, message } }`. `docs/api-contract.md` is out of date — it
  pins v1's codes, not v2's. The current status codes and error codes are listed in
  [the v2 README](backend-v2/lambda-functions/ymca-api/README.md#status-codes). The
  frontend branches on **status**, not on `code`, so a new code is safe but a changed
  status is not.
- Dates are `YYYY-MM-DD`; timestamps are ISO-8601 with no milliseconds.
- A complete record is required. Every field on a program and an outcome must be filled
  in, or the request is refused with `422 validation_failed` naming the field — nothing
  partial is saved. The only exceptions are server-side: `logoUrl` may be left out (a new
  outcome gets the placeholder; an edit keeps the current logo), and `updatedAt` is simply
  absent until a record is first edited.

## Privacy

Neither table has a place for a client name, address, date of birth, or case note — or
for anyone's age or social status. An outcome records only how many people were served in
each county: a group in a place, never a person. If a funder asks for client-level or
demographic reporting, that's a conversation with Kelly before it is an attribute.
