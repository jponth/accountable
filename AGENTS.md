# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far
- `docs/trace_matrix.md`: each spec requirement, the plan phase that builds it, and the tests that prove it

Update `docs/STATUS.md` when you finish a piece of work

When referencing spec IDs (in plans, tests, status notes or the trace matrix), list each one individually, e.g. `RULE-01, RULE-02, RULE-03`. Never use ranges like `RULE-01 to RULE-03`, so a plain search finds every ID

## Testing

Run `npm test` from the repo root before calling any work done. It regenerates the API types, then runs the backend unit tests (pytest), the frontend type check and unit tests (tsc + vitest), and the Playwright end-to-end tests, in that order. It stops at the first failure and exits non-zero, so it only passes when everything passes. Run a single layer with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`
