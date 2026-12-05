# Frontend

**Owner: James.** React + TypeScript on Vite, with React Router.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck, then production build into dist/
npm run typecheck  # types only
```

**It runs against the live v2 API.** Every page reads and writes programs and outcomes
through `/api/v2` — the Lambda function in
[`../backend-v2/lambda-functions/ymca-api`](../backend-v2/lambda-functions/ymca-api). Turn
that on in `frontend/.env.local` (see [Running against the live API](#running-against-the-live-api)).
Without it the app starts on the old stub in `src/mocks/`, which only knows the v1 `/api`
routes, so the pages load but show "no route" errors. Open work lives in
[`../FRONTEND_TODO.md`](../FRONTEND_TODO.md).

No login: anyone with the app can view, add, edit, and delete programs and outcomes.

## Screens

The nav has three tabs: **Overview**, **Programs**, and **Outcomes**. Program pages keep
their original `/grants` paths, and routing is by hash (`/#/grants/…`), so the address bar
shows `grants` even though every screen says "program".

| Route | Screen |
| --- | --- |
| `/` | Overview — Funding Summary and People Served by County pies, and each program's funding bar |
| `/grants` | Programs — table of amounts requested, received, and people served; search by name or funder |
| `/grants/new` | For for adding a new Program |
| `/grants/:grantId` | One program — Funding, People Served, and Program Schedule pies, and the program's associated outcomes |
| `/grants/:grantId/edit` | Edit a program, or delete. A program MUST have no outcomes to be eligible for deletion|
| `/grants/:grantId/outcomes/new` | Record or add an outcome to a program |
| `/outcomes` | Outcomes — East Tennessee county map and all records, newest first |
| `/outcomes/new` | Record or add an outcome to a program |
| `/outcomes/:outcomeId` | One outcome — initiative logo, county map, description, goal, and result |
| `/outcomes/:outcomeId/edit` | Edit an outcome, move it to another program, or delete it |

Names link through: a program's name opens its page, an initiative opens its outcome, and
the last name in a page's breadcrumb opens its edit form.

## Layout

```
src/
  pages/                One file per screen (see Screens). Data in, markup out.
  components/
    ProgramForm.tsx       The program form, shared by New and Edit.
    OutcomeForm.tsx       The outcome form, shared by Record and Edit: county entries,
                          initiative image, and a locked state for deletes.
    SummaryPie.tsx        The pie panel behind every chart: centred title, sweep-in,
                          hover, and the totals list.
    FundingSummary.tsx, PeopleServedSummary.tsx, ProgramScheduleSummary.tsx
                          The three pies, each built on SummaryPie.
    ProgramFundingList.tsx  The Overview's funding bar per program.
    CountyMap.tsx         East Tennessee by county, shaded by people served.
    OutcomeTable.tsx      Initiative, description, goal, result — with optional links.
    InitiativeImagePicker.tsx  Choose, preview, change, or remove an initiative logo.
    Field.tsx, StateMessage.tsx  Form fields; loading, empty, and error messages.
  api/
    client.ts           The only place fetch is called. The v2 calls (programs,
                        outcomes, images) are the ones in use; the v1 ones remain
                        beside them.
    mode.ts             Live API or stub, decided at startup from VITE_API_MODE.
  hooks/useApiResource.ts  Fetch on mount; expose loading, error, and data.
  outcome-totals.ts     People served by county and by program, and outcome table rows —
                        so every page adds things up the same way.
  geo/east-tennessee.ts The 33 counties, shared by the map and the outcome form.
  types.ts              Domain types: the v2 Program and ProgramOutcome, plus v1's.
  format.ts             Money, number, and date formatting.
  styles.css            Design tokens and brand colours, then plain CSS.
  mocks/                The v1 stub API — the fallback when live mode is off.
  placeholders/, components/StatusBadge.tsx
                        Unused now that every page reads live data; safe to delete.

public/brand/           YMCA marks and lockups, plus helper_images/, the sample
                        initiative logos.
```

## Running against the live API

Copy `.env.example` to `.env.local` (gitignored) and set two lines:

```
VITE_API_MODE=live
API_PROXY_TARGET=https://<api-id>.execute-api.us-east-1.amazonaws.com/prod
```

`API_PROXY_TARGET` is the API Gateway invoke URL, stage included. The dev server proxies
every `/api` request there and keeps the stage, so `/api/v2/programs` becomes
`/prod/api/v2/programs` — the browser only ever talks to localhost, so CORS never comes
into it. Restart `npm run dev` after changing `.env.local`; it's read once at startup.

Leave `VITE_API_MODE` in `.env.local` unset, mistyped, or empty and the app falls back to the v1 stub in
`src/mocks/` — on purpose, so a misconfiguration shows sample-data errors rather than a
blank page. The browser console says which mode it's in, and why.

`VITE_API_MODE` is baked in when the app is built, so a production build is live or stub
for good; `npm run build:demo` forces the stub. `API_PROXY_TARGET` only configures the dev
server, so a build served anywhere else has no proxy: set `VITE_API_BASE_URL` to the API's
address, and add that site's origin to the API's CORS settings (today only
`http://localhost:5173` is allowed).

## Conventions

- Explicit types on exported functions and props; `strict` is on.
- Every API call goes through `api` in `src/api/client.ts` — no bare `fetch` in a component.
- Money stays a decimal string until it's formatted. Don't put it in a `number`.
- Every form field is required. Save stays disabled until the form is complete; the API checks
  formats (real dates, an end after the start, money like `"50000.00"`) and its message
  shows under the form.
- Create and edit share one form per record — `ProgramForm`, `OutcomeForm` — so the two
  can't drift apart.
- Deletes ask first, then lock the whole page until they finish. A program with outcomes
  can't be deleted; its Delete button says why on hover.
- Dates are formatted with `formatDate` so a calendar date never shifts a day across time
  zones.
- Totals come from `outcome-totals.ts`, and the county list from `geo/east-tennessee.ts`,
  so every page adds up and names counties the same way.
- Links are brand purple, underlined on hover; only the name itself is clickable.
- The Programs search belongs in the URL, so a filtered view can be shared.
- Outcomes hold counts by county. Never a client name, address, or case detail.

## Third-party dependencies

Kept deliberately few. Everything not listed here is plain React and CSS.

| Package | What it's for | Used by |
| --- | --- | --- |
| `react`, `react-dom` | The UI | Everything |
| `react-router-dom` | Routing, with hash URLs (`/#/grants/…`) | `App.tsx`, every page |
| `recharts` | Charts as React components, with tooltips, legends, and animation | `SummaryPie.tsx` — every pie |
| `d3-geo` | Turns county outlines into SVG paths with a map projection | `CountyMap.tsx` |
| `topojson-client` | Reads the compact TopoJSON the outlines ship in, for `d3-geo` | `CountyMap.tsx` |
| `us-atlas` | The Census Bureau's county boundaries as TopoJSON, bundled locally — no map service or API key. Counties match by FIPS code; Tennessee's start with `47`. Loaded only when a map is shown | `CountyMap.tsx` |

Development only: `vite` and `@vitejs/plugin-react` (dev server and build), `typescript`,
and type definitions — `@types/react`, `@types/react-dom`, `@types/d3-geo`,
`@types/topojson-client`.
