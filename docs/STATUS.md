# Status

## Current stage: Build done (Phases 0 to 7); hand-over walk-through (Phase 8) still to do

## Run it

- Install once: `npm install` (needs Node 24+, `uv`, and Google Chrome for the end-to-end tests)
- Start: `npm run dev`, then open http://localhost:5173. The first start creates `data/accountable.db` with the sample data.
- Reset to the sample data: `npm run seed`
- Test everything: `npm test` (regenerates API types, then backend, frontend and end-to-end tests). The e2e run starts its own servers on ports 8001 and 5174 with its own database, so it works alongside `npm run dev`.

## Done

Plan (done): intent refined and approved.

Design (done, approved 2026-12-09): `docs/spec.md` (112 requirement IDs), `docs/TECH_STACK.md`, mockup C (Ledger) chosen.

Build (done, 2026-12-10), following `docs/changes/mvp/plan.md`:
- Phase 0, scaffold: npm workspaces, uv project, Vite + React + TS, tokens and bundled fonts, `GET /api/health`.
- Phase 1, database and rules: `db.py`, `clock.py`, `rules.py`, deterministic `seed.py` (15 organizations, 50 contacts, 43 deals, 161 activities).
- Phase 2, API: every endpoint in TECH_STACK's API table, with shared read definitions in `queries.py`.
- Phase 3, frontend foundation: API client, generated types, query keys, hooks, `lib/` (format, stages, pipeline), shared components.
- Phase 4, Organizations, Contacts and Deals list and detail pages, with the cascade confirmation, Show inactive and Reactivate.
- Phase 5, Pipeline: dnd-kit board with mouse and keyboard moves, a "Move to stage" menu, optimistic totals and rollback on failure.
- Phase 6, Dashboard: figure strip, revenue line chart (dashed "so far" month), deals-won bars, funnel, follow-ups, recent activity.
- Phase 7, global search (`/` to focus, arrows, Enter, Esc), skeletons, empty and error states, keyboard and axe passes.

Tests (all passing in `npm test`): 134 backend (pytest), 43 frontend (Vitest), 40 end-to-end (Playwright, Chrome, includes axe on every screen). `docs/trace_matrix.md` updated: 87 requirements proved by automated tests, 25 checked by hand, no gaps.

`npm test` verified on 2026-12-11: all 200 tests pass, exit 0; a deliberately failing test makes it exit 1. Documented in AGENTS.md under Testing.

Mockup check (2026-12-11): dashboard and pipeline compared side by side with the C mockups in a real browser at 1440px. Fixed: pipeline columns now share one height, with "Add deal" directly under the last card; Follow-ups and Recent activity panels now share one height. Other differences are agreed in the spec or listed below (nav icons, LIB-07; stage bars on two tiles, DASH-07; funnel values above the steps).

## Choices made during Build

- `--ink-muted` is `#4F6A75`, not the spec's `#5B7681`. The spec value passes on white but falls under 4.5:1 on `--page`, `--soft` and `--late-tint`, and axe flagged it.
- Overdue tags and "Late" badges use `alert-text` (`#B8213F`) as their fill with white text. Solid Raspberry with white text fails contrast at that size (spec concern 3).
- Funnel values sit above each step in ink rather than inside it, because white on Cerulean at that size fails contrast.
- TanStack Table is pinned to v8; v9 is a new API.
- The pipeline's left and right arrow keys use a small column-to-column coordinate getter. dnd-kit's default getter misreads the tilted lifted card as being one pixel to the left and keeps it in the same column.
- Vite 8 allows one dev server per project, so the e2e server runs with `--bypass-lock`.
- After any change, the hooks refresh every record query (`api/invalidate.ts`) rather than a hand-picked list. With this little data it costs nothing and nothing goes stale.

## Review of `mvp` against `main` (2026-12-11, using `docs/REVIEW.md`)

Important:
1. A note or stage change logged on a deal whose main contact is inactive was linked to that contact, so it was saved and then hidden everywhere (RULE-13, RULE-15). `rules.log_activity` and `rules.apply_stage_change` linked the contact without checking it was active.
2. A website typed without `https://` (for example `acme.com`) became a link inside the app and opened an error page (REC-02). Nothing checked the website field.

Not blocking:
3. On the dashboard, a follow-up checkbox stayed ticked when marking it done failed (DASH-11).
4. Two choices from Build differed from `docs/spec.md` without the spec saying so: `ink-muted` `#4F6A75` (COL-01), and overdue and "Late" tags filled with `alert-text` (SURF-04).
5. STATE-01, STATE-02 and STATE-03 had no automated test.

Fixed (2026-12-11), `npm test` passes with exit 0:
1. The app links a deal's main contact to a new activity or stage change only if that contact is active (`rules._active_contact_id`). Tests in `test_rules.py` and `test_api_activities.py`.
2. The backend adds `https://` to a website with no scheme and refuses anything that isn't an http or https address (422 beside the field). The form placeholder now reads `acme.com`. Tests in `test_api_organizations.py`.
3. The follow-up checkbox is ticked only while saving and after a successful save, and unticks on failure. Test in `FollowUps.test.tsx`.
4. `docs/spec.md` COL-01 and SURF-04 now match what was built.
5. `DealsPage.test.tsx` covers STATE-01, STATE-02 and STATE-03.

Open question: Won and Lost deals stay active when their organization is deactivated, but their main contact usually goes inactive with it. Under RULE-13 the deal's history then stops showing on its timeline. That follows the spec as written. Change RULE-13 if those timelines should stay visible.

## Docs reorganized (2026-12-14, branch `harness`)

- `intent.md` and `plan.md` moved to `docs/changes/mvp/`. Each future change gets its own `docs/changes/<branch name>/` folder.
- `docs/spec.md` now describes the whole product and is the authority on it. It holds the problem statement, users, constraints and what's out of scope; the old "Concerns" are now "Decisions".
- AGENTS.md says to read `docs/spec.md` first, and only the current change's folder. `docs/REVIEW.md` now flags code that `docs/spec.md` doesn't describe. No code changed.

## Next

- Phase 8 hand-over: walk through every section in a real browser against the mockups (success criterion 11).
- Decide whether RULE-13 should keep a won or lost deal's timeline visible after its organization (and so its main contact) is deactivated (see the review above).
