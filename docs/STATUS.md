# Status

## Current stage: Design (approved); Build not started

Plan (done):
- Intent refined (`docs/intent.md`): records are never deleted, only made inactive; stage probabilities set; won deals make their contact a customer; required fields, dashboard window, sample data size, and speed and keyboard-accessibility criteria added.

Design (done, approved 2026-12-09):
- Spec written (`docs/spec.md`): requirements, sample data and visual design, with concerns at the top. Concern 1 resolved: an organization's cascade reaches only its open deals. The other concerns are accepted as the spec describes.
- Technical design in `docs/TECH_STACK.md`: architecture, folder layout, backend, database (tables, columns, types, foreign keys, constraints and indexes), API, frontend libraries, plain CSS with CSS variables and CSS Modules, plain React state for forms, ports, and how tests get their own database.
- Three mockups of the dashboard and pipeline in `docs/mockups/` (A Calm, B Midnight sidebar, C Ledger), each with dashboard and pipeline screenshots. Open `<name>.html#dashboard` or `#pipeline` in a browser.
- Mockup C (Ledger) chosen and recorded in `docs/spec.md`, with the design updated to match it. Added global search; defined the funnel as value that reached each stage.
- Requirement IDs added to `docs/spec.md` (for example `RULE-03`, `DASH-10`, `PIPE-06`): 112 IDs in 21 groups, listed in a prefix table at the top of Requirements. Wording unchanged.

Build (started):
- Plan written (`docs/plan.md`): files that change, nine phases of work (scaffold, database and rules, API, frontend foundation, list and detail screens, pipeline, dashboard, search and polish, hand-over), decisions the spec left open, risks, and the unit and end-to-end tests.
- Plan tagged with requirement IDs: a "Covers" line per phase and bracketed IDs on each test. `docs/trace_matrix.md` maps all 112 requirements to phases and tests: 81 proved by automated tests, 25 checked by hand (visual design, library choices), 6 gaps (FORM-03 save toast, SEED-02 and SEED-08 seed dates, STATE-01, STATE-02, STATE-03 loading, empty and error states). Gaps to be decided before Build.
- Structure review: added `backend/app/queries.py` for read definitions several routers share (open, late, expected revenue, follow-ups, visible activities); frontend API types now generated from the OpenAPI schema (`npm run gen:types`, checked by `npm test`); query keys in `api/keys.ts`; dropped the non-existent "pipeline" query key; noted when to split `rules.py` and `schemas.py`. Spec IDs are listed one by one, never as ranges.

Next: build from `docs/plan.md`, once it has been reviewed.

No code yet. Build, Test and Deploy have not started.
