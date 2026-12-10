# Status

## Current stage: Design (approved); Build not started

Plan (done):
- Intent refined (`docs/intent.md`): records are never deleted, only made inactive; stage probabilities set; won deals make their contact a customer; required fields, dashboard window, sample data size, and speed and keyboard-accessibility criteria added.

Design (done, approved 2026-12-09):
- Spec written (`docs/spec.md`): requirements, sample data and visual design, with concerns at the top. Concern 1 resolved: an organization's cascade reaches only its open deals. The other concerns are accepted as the spec describes.
- Technical design in `docs/TECH_STACK.md`: architecture, folder layout, backend, database (tables, columns, types, foreign keys, constraints and indexes), API, frontend libraries, plain CSS with CSS variables and CSS Modules, plain React state for forms, ports, and how tests get their own database.
- Three mockups of the dashboard and pipeline in `docs/mockups/` (A Calm, B Midnight sidebar, C Ledger), each with dashboard and pipeline screenshots. Open `<name>.html#dashboard` or `#pipeline` in a browser.
- Mockup C (Ledger) chosen and recorded in `docs/spec.md`, with the design updated to match it. Added global search; defined the funnel as value that reached each stage.

Next: Build, starting with `docs/plan.md`. Waiting for the go-ahead.

No code yet. Build, Test and Deploy have not started.
