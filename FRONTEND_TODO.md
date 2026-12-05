# Frontend status, architecture, and TODO

Working notes for the frontend. **Owner: James.** Updated 2026-12-05.

All modifications since the hackathon can be found on `demo-modifications/*` branches, merged into `milestone/demo-modifications`.

---

## Deployed

**https://ymca-grants-outcomes.redeep.dev** — unlisted; send the full link including
`?share=`, which sets a cookie on first visit (a bare deep link fails until then).

**It's out of date.** The deployed site is the November prototype: the stub API, fictional
grants, status filters, and the by-zip view. None of the redesign or the live v2 data is
on it. Don't send it as "the app" until it's redeployed.

Redeploying the current app as a stub build is as before:

```bash
cd frontend && npm run build:demo
redeepctl publish ./dist --target managed \
  --id 53070C68-BEC9-4052-89FA-AAF38DAB6604 \
  --name "YMCA Programs & Outcomes" --kind page --entry index.html --visibility unlisted
```

But the stub only answers v1 routes, so a stub build of today's app shows "no route" on
every page. A useful deployment needs the live API instead: build with `VITE_API_MODE=live`
and `VITE_API_BASE_URL` set to the API Gateway stage, and add the site's origin to the
API's CORS settings (today only `http://localhost:5173` is allowed).

**`build:demo`, not `build`,** whenever the stub is wanted: Vite bakes `VITE_API_MODE` in at
build time, so a plain `build` on a machine with a live `.env.local` ships a live bundle.
Pass `--id` or it publishes a second site; `redeepctl deployments rollback <id> <version>`
goes back.

## Status

**Working today, against the live v2 API** (`/api/v2`, the `ymca-api` Lambda), run locally
through the Vite proxy. No login. Every screen reads and writes real data: programs and
outcomes can be created, viewed, edited, and deleted, and outcomes moved between programs.

| Screen | Route | State |
| --- | --- | --- |
| Overview | `/` | Built — Funding Summary and People Served by County pies, a list of each program with a bar of funding percentage/ |
| Programs | `/grants` | Built — amounts and people served per program; search held in the URL |
| New Program | `/grants/new` | Built — every field required; lands on the new program |
| Program detail | `/grants/:grantId` | Built — Funding, People Served, and Program Schedule pies; its outcomes |
| Edit program | `/grants/:grantId/edit` | Built — pre-filled; delete only once it has no outcomes |
| Outcomes | `/outcomes` | Built — East Tennessee county map, all records newest first |
| Record outcome | `/outcomes/new` · `/grants/:grantId/outcomes/new` | Built — county entries, optional initiative logo |
| Outcome detail | `/outcomes/:outcomeId` | Built — logo, county map, description, goal, result |
| Edit outcome | `/outcomes/:outcomeId/edit` | Built — pre-filled; change logo, move program, delete |
| Not found | `*` | Built |

Setup and the screen-by-screen detail are in [`frontend/README.md`](frontend/README.md).

### Verified

- `tsc --noEmit` and the production build pass.
- **Clicked through in a browser against AWS:** creating, editing, and deleting programs
  and outcomes; moving an outcome between programs; uploading, changing, and removing an
  initiative logo; the delete guard on a program with outcomes; every chart, the county map,
  and the links between pages.
- The backend's rules (validation, delete guards, the move transaction) were checked
  offline against a stand-in database before each deploy; see the v2 backend README.
- **Still unseen:** mobile widths and keyboard-only use.

---

## Architecture

The folder layout is in [`frontend/README.md`](frontend/README.md#layout).

**Rule:** no component calls `fetch` directly. Everything goes through `api` in
`src/api/client.ts`.

### The stub, and the fallback

`src/mocks/mockServer.ts` patches `globalThis.fetch` and answers the **v1** `/api/*` routes
from an in-memory store. It was the development backend before v2 existed. It doesn't know
`/api/v2`, so today it's only a fallback: with live mode off, pages load but show "no
route" errors.

`src/api/mode.ts` decides once at startup and announces it in the console. Live needs an
explicit `VITE_API_MODE=live`; anything else lands on the stub. Measured behaviour:

| `.env.local` | Build | Result |
| --- | --- | --- |
| absent | `build` | **stub** |
| `VITE_API_MODE=live` | `build` | live |
| `VITE_API_MODE=live` | `build:demo` | **stub** |
| `VITE_API_MODE=Live` (typo) | `build` | **stub**, and warns |
| present, no mode line | `build` | **stub** |
| `VITE_API_MODE=` (empty) | `build` | **stub** |

It falls *back* rather than forward on purpose: a half-configured live mode leaves a dead
app, and whoever is looking at it usually can't tell "misconfigured" from "broken".

---

## TODO

### Decisions waiting on James
- [ ] **Font.** The YMCA brand guide specifies Cachet Pro, falling back to Verdana. The app
      uses Avenir Next. Cachet Pro is licensed and not bundled, and Verdana would
      noticeably coarsen the UI — a deliberate deviation someone should bless or overrule
      before funder-facing output.
- [ ] **"Add Funding" on the Overview.** The sketch says "Add Program"; it was left as
      "Add Funding" on purpose, pending a decision.

### Next up
- [ ] Redeploy the demo site — with the live API, per "Deployed" above — or retire the link.
- [ ] Empty states for a brand-new install: zero programs or outcomes should read as a
      welcome, not a bug.
- [ ] Loading skeletons instead of "Loading…" text.
- [ ] Delete `src/placeholders/` and `components/StatusBadge.tsx` — nothing uses them now.

### Before anyone demos it
- [ ] Keyboard pass: focus rings on nav and links, tab order through the forms.
- [ ] Mobile width — the tables need a horizontal scroll container below ~700px.
- [ ] Turn the CloudFront images distribution on before presenting, or logos show broken.

### Later
- [ ] Pagination once the lists outgrow one screen (`{ items, total }` already allows it).
- [ ] "N outcomes recorded" back in the Overview subtitle, now that outcomes are live.

### Deferred, named so they stay decisions
- [ ] **Auth.** No login by design for the demo. When it lands, the route guard goes in
      `App.tsx` and the token goes in the `request()` helper in `client.ts` — nowhere else.
- [ ] **Deliverables and deadlines as records** — a program has one start and end date;
      real grants have several reporting deadlines. A backend model change first.
- [ ] **Funders as records**, instead of free text on the program.
- [ ] **Flexible outcome measures** — the deck's measure library, replacing today's fixed
      outcome fields. The big one.
- [ ] **Saved views and the MCP layer** — phases 3 and 4 in the README.
- [ ] **Export** to CSV/PDF for funder reports.
- [ ] **Tests.** No runner yet. The checks run before each change were throwaway; pinning
      them in Vitest is the obvious start.

---

## Decisions

| Decision | Why | Revisit when |
| --- | --- | --- |
| React Router | Kelly needs to bookmark and share a program URL; the back button has to work | — |
| **Hash** routing, not history | Redeep's static hosting has no SPA fallback — measured 2026-11-19: history routing 404s on refresh or a shared link. Hashing keeps every request at `/`. Cost: the `#` in `/#/grants/…` | Moving to a host that rewrites unknown paths to `index.html` — then switch back in `main.tsx` |
| Program pages keep `/grants` paths | The rename to "program" was done in the wording only, so no link or route broke | A real URL migration is worth the churn |
| Live v2 API, stub as fallback only | v2 is the system of record; the stub stays so a misconfigured setup fails visibly, not blankly | The stub is deleted outright |
| One shared form per record | `ProgramForm` and `OutcomeForm` serve both create and edit, so the two can't drift | — |
| **Every field required** | Charts and totals need complete records; partial saves were the PoC's rule and were reversed | Staff need drafts |
| Totals added up in the frontend | `outcome-totals.ts` is the one place that adds by county and by program; the API stays plain | Data outgrows a full-list read |
| Search lives in the URL (`/grants?q=…`) | A filtered list is shareable, and the back button behaves | — |
| `useApiResource` over TanStack Query | ~50 lines, no dependency, enough for these screens | Caching or invalidation starts hurting |
| Plain CSS with brand tokens, plus Recharts and d3-geo | No component library to fight; charts and the map are the only heavy pieces | Someone wants a component library — decide before much is built on it |
| Money as decimal strings | Floats lose cents; formatting happens at the edge | — |
