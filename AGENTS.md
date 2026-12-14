# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today, and it's the authority on what the app does
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards, follow them when writing code
- The brand skill (`.claude/skills/brand/`): the look, for UI work
- `docs/STATUS.md`: what's done so far
- `docs/trace_matrix.md`: each spec requirement, the plan phase that builds it, and the tests that prove it
- `docs/REVIEW.md`: the review policy

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after the git branch it's built on, holding its `intent.md` (what the change is for) and `plan.md` (how it gets built). For example, the first version is in `docs/changes/mvp/`.

Only read the current change's folder, the one matching the current branch. The other folders are history: what's in them is already in `docs/spec.md` or was replaced. A change updates `docs/spec.md` so it describes the product as it will be once the change is merged.

Update `docs/STATUS.md` when you finish a piece of work

When referencing spec IDs (in plans, tests, status notes or the trace matrix), list each one individually, e.g. `RULE-01, RULE-02, RULE-03`. Never use ranges like `RULE-01 to RULE-03`, so a plain search finds every ID

## Testing

Run `npm test` from the repo root before calling any work done. It regenerates the API types, then runs the backend unit tests (pytest), the frontend type check and unit tests (tsc + vitest), and the Playwright end-to-end tests, in that order. It stops at the first failure and exits non-zero, so it only passes when everything passes. Run a single layer with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`
