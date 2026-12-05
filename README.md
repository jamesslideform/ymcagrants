# YMCA Programs & Outcomes

One place where every program, the funding it asked for and received, and the outcomes it
delivered live together — and can be read at a glance without opening Excel.

Built for the **YMCA of East Tennessee** at Hack for Nonprofits 2026.

| Role | Who |
| --- | --- |
| Product | James Horey |
| Frontend | James Horey |
| Backend | Mike |
| YMCA team lead | Kelly Martin |

---

## What it does today

A working demo, end to end on AWS. Everything a viewer sees is live data — no sample
numbers.

1. **Programs** — name, funder, start and end dates, amount requested, amount received.
   Create, view, edit, and delete; a program with outcomes can't be deleted until they're
   gone.
2. **Outcomes** — what a program achieved: an initiative (with an optional logo), people
   served by county across East Tennessee's 33 counties, a description, a goal, and a
   result. Create, view, edit, move to another program, and delete.
3. **Overview** — a Funding Summary pie (received vs. outstanding), People Served by
   County, and each program's funding bar, purple until met, green when fully funded, sky
   blue when it exceeds the request.
4. **Program pages** — Funding, People Served, and Program Schedule (time elapsed vs.
   remaining) pies, and the program's outcomes.
5. **Outcomes page** — a county map of East Tennessee shaded by people served, and every
   outcome, newest first. Each outcome has its own page with its map, logo, and details.

Every field is required, deletes ask first, and names link through to their pages. Still
deferred — the flexible measure library, saved views, the MCP layer, CSV import and
export, auth — is under [Roadmap](#roadmap).

## The problem

Grant funding currently lives in three places that don't talk to each other: an Excel
spreadsheet (award amount, funder, grant period), DaxKo (membership and service
utilization, mostly for the gym), and a scatter of files, inboxes, and staff memory
(requirements, deadlines, deliverables, outcomes). Every funder report is reassembled by
hand, and nothing connects a grant to the program it funds or the outcome it promised.

## Architecture

```
 Browser ──▶ Vite dev server ──▶ API Gateway ──▶ Lambda  ymca-api ──▶ DynamoDB
 (React)      /api proxy          /api/v2/{proxy+}                     ├─ ymcagrants-v2-programs
    │                                                    │             └─ ymcagrants-v2-outcomes
    │                                                    │
    │                                                    └─ uploads ──▶ S3  ymcagrants-etn-v2-images
    │                                                                       (private)
    └──────────────── initiative logos ◀── CloudFront ◀──────────────────────┘
```

- **Frontend** — React + TypeScript on Vite. Every request goes to `/api/v2`; locally, the
  dev server proxies it to API Gateway, so the browser never calls AWS directly.
- **API** — one Lambda function, `ymca-api`, behind API Gateway's `/api/v2/{proxy+}`
  route. It validates every request, works out each outcome's people-served total, and is
  the only thing that reads or writes the data. Page-level totals (by county, by program)
  are added up in the frontend.
- **Data** — two DynamoDB tables. A program is one item; its outcomes are stored under it
  (keyed by `programId`), so a program's outcomes come back in one query. Outcomes carry
  their county entries with them.
- **Images** — initiative logos upload through the API into a private S3 bucket and are
  served only through CloudFront.
- **Everything is in us-east-1**, pay-per-request, and effectively free at demo volume.

The details — endpoints, record shapes, configuration, permissions, and deploying — are in
[`backend-v2/lambda-functions/ymca-api/README.md`](backend-v2/lambda-functions/ymca-api/README.md).

**The original v1 backend still runs** behind `/api/{proxy+}` (one `ymcagrants` table, a
grant-and-zip-code model), but the app no longer uses it. Its design is in
[`docs/data-model.md`](docs/data-model.md) and [`docs/api-contract.md`](docs/api-contract.md),
both marked legacy.

## Repository layout

```
frontend/           React + TypeScript + Vite. Overview, grants, outcomes.  (James)
backend-v2/            Node + AWS + DynamoDB + Cloudfront + S3. Ten endpoints. (Mike)
docs/               Product deck, requirements packet, data model, API contract.
assets/brand/       YMCA logos, palette, and the Y's brand guide.
FRONTEND_TODO.md    Frontend status, architecture, decisions, open items.
BACKEND_TODO.md     Backend status and open items.
```

The two TODO files are the working notes — start there rather than reading the code, and
keep them honest when something lands.

The frontend and backend are separate deployables that meet at one HTTP contract. Nothing
in `frontend/` imports from `backend/`.

## Getting started

**Frontend**

```bash
cd frontend
npm install
```

Create `frontend/.env.local` (gitignored) pointing at the live API:

```
VITE_API_MODE=live
API_PROXY_TARGET=https://<api-id>.execute-api.us-east-1.amazonaws.com/prod
```

```bash
npm run dev          # http://localhost:5173 — proxies /api to API_PROXY_TARGET
```

Without those two lines the app falls back to the old v1 stub, and the pages show "no
route" errors. More in [`frontend/README.md`](frontend/README.md#running-against-the-live-api).

**Backend**

Nothing to run locally: the API is the `ymca-api` Lambda function on AWS. To change it,
edit [`backend-v2/lambda-functions/ymca-api/src/handler.js`](backend-v2/lambda-functions/ymca-api/src/handler.js),
zip it, and upload it — the steps, settings, and permissions are in
[`backend-v2/lambda-functions/ymca-api/README.md`](backend-v2/lambda-functions/ymca-api/README.md).

## What "done" looks like

The product goals from the packet. The PoC is a first pass at 1 and 2.

1. Every active grant in one record — amount, period, deadlines, program. - LARGELY MET
2. Funding tied to what it bought — each grant links to the outcomes it promised. - LARGELY MET
3. Leadership can look without asking — one dashboard, no request to staff. - LARGELY MET
4. Reports take minutes, not days — filtered, reviewed, exported from the app.

## Roadmap

| Phase | Scope | Demo |
| --- | --- | --- |
| **0 · Proof of concept (today)** | Grant form, outcome form, outcomes by zip, on DynamoDB. | Submit a grant, record an outcome, watch the zip totals change. - DONE |
| **1 · Foundation** | Deliverables and deadlines, grant detail and edit, seed data, real validation. | Kelly enters a real grant and finds it again. |
| **2 · Outcomes engine** | Measure library so outcome questions are data, not fixed fields. Targets, cadence, CSV import. | 412 youth served lands against a target of 350. |
| **3 · Dashboard** | Leadership view, filters, group-by, saved views, export. | The leadership screen, with real grants on it. |
| **4 · MCP layer** | Tool surface over the same API, query builder, views written by Claude. | Ask a question in Claude; the chart appears in the app. |

Phase 2 is where the deck's core design decision lands: today's six fixed outcome fields
become a measure library, so a new funder question is a form entry rather than a code
change. Worth doing early — "how many kids were positively affected?" is one funder's
phrasing of a question the next funder will ask differently.

## Constraints we design around

From the YMCA packet. Design rules, not disclaimers.

- **Client privacy.** Social work detail stays out of this system. Outcomes record counts
  of people served by county — a group in a place, never a person. There is no field for a
  name, address, date of birth, or case note.
- **Staff time.** Data entry happens between other jobs. The forms stay short, counties
  come from a list rather than being typed, and a county entered twice cumulatively adds.
- **Complete records.** The packet started from "partial records must save"; the demo
  went the other way. Every field on a program and an outcome is required, so every chart
  and total is built on complete data. If real entry shows staff need to save drafts, that
  is the rule to revisit.
- **Budget and handoff.** Boring, cheap hosting: Lambda, DynamoDB, S3, and CloudFront, all
  pay-per-request and effectively free at this volume. Assume whoever maintains this in a
  year was not at the hackathon — the READMEs and the v2 backend README are written for
  them. Export is still to come.

## How we work

- `main` stays deployable. Branch per change: `poc/grant-form`, `fix/zip-grouping`.
- Pull requests, even small ones — they're how the three of us stay in sync over a weekend.
- The data model and API contract are the shared agreement. Change them in a PR, not in
  passing.
- Seed data lives in the repo so everyone develops against the same grants.

## Open questions for Kelly

- Which five grants should we model first?
- Which outcome questions and reports do the top funders require?
- What can we export from DaxKo, and in what format?
- Who owns the app after the weekend, and where does it run?
