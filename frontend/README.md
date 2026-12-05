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
that on in `frontend/.env.local` (see [Running against the live API](#switching-to-the-real-backend)).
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
  pages/           One file per screen.
  components/      Field, SelectField, TextAreaField, StatusBadge, StateMessage.
  hooks/           useApiResource — fetch on mount, expose loading/error/data.
  api/client.ts    The only place fetch is called. Typed against docs/api-contract.md.
  mocks/           The stub API. Deleted at migration.
  types.ts         Domain types mirroring the contract.
  format.ts        Money, number, and date formatting.
  styles.css       Design tokens from the product deck, then plain CSS.
```

## Switching to the real backend

Set `VITE_API_MODE=live` in `.env.local`, check the proxy target in `vite.config.ts`, then
delete `src/mocks/` and its import in `main.tsx`. Nothing else changes — the stub answers
at the `fetch` layer, so the app already runs its real request code.

Point at a deployed API instead with `VITE_API_BASE_URL`.

## Conventions

- Explicit types on exported functions and props; `strict` is on.
- Every API call goes through `api` in `src/api/client.ts` — no bare `fetch` in a component.
- Money stays a decimal string until it's formatted. Don't put it in a `number`.
- A blank input submits as `null`, not `""`. Partial records are legal; empty strings
  pretending to be data are not.
- Dates are formatted with `formatDate` so a calendar date never shifts a day across time
  zones.
- Filters belong in the URL, so a filtered view can be shared.
- Outcomes hold counts and categories. Never a client name, address, or case detail.


## 3rd party dependencies

### Recharts - Charts written as React components (`<PieChart><Pie/></PieChart>`), with tooltips, legends and animation built in.

### d3-geo - Turns map outlines into SVG paths with a map projection; draws the East Tennessee county map on the Outcomes page.

### topojson-client - Reads the compact TopoJSON format that the county outlines ship in and converts them for `d3-geo`.

### us-atlas - The U.S. Census Bureau's county boundaries as TopoJSON, bundled locally (no map service or API key). Counties are matched by FIPS code; Tennessee's start with `47`.

Type definitions for the first two are installed as dev dependencies: `@types/d3-geo` and `@types/topojson-client`.
