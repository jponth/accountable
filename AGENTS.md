# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It is the short summary of the whole product as it stands today, with an index of the area files in `docs/specs/` (one per product area, such as `docs/specs/deals.md`). Together they are the authority on what the app does. After `docs/spec.md`, read only the area files the current change touches
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards, follow them when writing code
- The brand skill (`.claude/skills/brand/`): the look, for UI work
- `docs/STATUS.md`: what's done so far
- `docs/trace_matrix.md`: each spec requirement, the plan phase that builds it, and the tests that prove it
- `docs/REVIEW.md`: the review policy
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after the git branch it's built on, holding its `intent.md` (what the change is for) and `plan.md` (how it gets built). For example, the first version is in `docs/changes/mvp/`.

Only read the current change's folder, the one matching the current branch. The other folders are history: what's in them is already in the spec or was replaced. A change updates the spec so it describes the product as it will be once the change is merged: every area file it affects, plus `docs/spec.md` when the summary or the index changes (a new area file, IDs moving between files), all in the same change. `frontend/src/styles/tokens.test.ts` reads the COL-01 table from `docs/specs/design.md`, so if COL-01 moves, change the path there too.

When Build departs from `plan.md` or the spec (a new token, a file that didn't need to change, a different value), update `plan.md` and the affected area files in the same step and say why in `docs/STATUS.md`. Don't leave it for the review to find.

Update `docs/STATUS.md` when you finish a piece of work

When referencing spec IDs (in plans, tests, status notes or the trace matrix), list each one individually, e.g. `RULE-01, RULE-02, RULE-03`. Never use ranges like `RULE-01 to RULE-03`, so a plain search finds every ID

## Checks

Run `npm run check` from the repo root before calling any work done. It runs, stopping at the first failure:

- Lint: Prettier and ESLint (recommended TypeScript, React Hooks and jsx-a11y rules) on the frontend, `ruff format` and `ruff check` on the backend, with a cyclomatic complexity limit of 15 per function on both. ESLint fails on warnings too
- Type checks: `tsc` for the frontend, `ty` for the backend
- Secrets: gitleaks over the git history and the working tree (the git-ignored `.env` is allowed)
- `npm test`, which fails if unit test coverage of the backend or the frontend is under 80%

`npm run check:quick` does the same without the end-to-end tests. `npm run format` fixes formatting. Don't loosen a rule to make a check pass: fix the code, or ask first.

Hooks:

- Git pre-commit (lefthook, `lefthook.yml`, set up by `npm install`): formats the staged files, then runs lint, type checks and gitleaks on the staged changes. No tests, so it stays quick
- Agent Stop hook (`.claude/hooks/check-on-stop.mjs`): when a turn ends with uncommitted changes, it runs `npm run check:quick` and sends any failure back to fix. It blocks once, then lets the turn end
- Agent PreToolUse hook (`.claude/hooks/protect-env.mjs`): blocks any edit to `.env`

CI (`.github/workflows/ci.yml`): on every push to any branch, one job named `check` runs gitleaks first, then `npm run check:quick`. It leaves out the end-to-end tests, so `npm run check` on your computer is the only run of them: run it before every merge

## Subagents

Subagents live in `.claude/agents/`. When one must not change something, enforce it with a hook script in its frontmatter (`.claude/hooks/`), not only with a line in its prompt.

- Leaving out Edit and Write doesn't make an agent read-only. Any tool that takes a path or filename can write files: Bash, and MCP tools such as Playwright's screenshot. Each one it gets needs a hook that limits what it can write and where
- Test the hook with allowed and blocked input before calling the agent done, then run the real tool once and check where its file actually landed: a hook can pass its own tests while the tool writes somewhere else
- Pin the version of any MCP server a hook relies on (`.mcp.json`), so a new release can't change where it writes. Check the hook again when you move the pin
- Existing hooks: `.claude/hooks/reviewer-readonly.mjs` (reviewer: read-only Bash), `.claude/hooks/ui-check-files.mjs` (ui-check: Playwright files only as `.playwright-mcp/<name>`)

## Testing

`npm test` runs every test. It regenerates the API types, then runs the backend unit tests (pytest), the frontend type check and unit tests (tsc + vitest), and the Playwright end-to-end tests, in that order. It stops at the first failure and exits non-zero, so it only passes when everything passes. Run a single layer with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`

Everything above runs on SQLite in local mode, but the shared app runs on Supabase's Postgres behind its pooler, on Render. `npm run test:postgres` runs the opt-in Postgres tests (`test_postgres.py`, `test_search_postgres.py`) against a throwaway Postgres in Docker, then removes it. Run it before merging any change to the database, the queries, the migrations or sign-in, and note the result in `docs/STATUS.md`. It isn't part of `npm run check`, so `docs/trace_matrix.md` marks what only it proves as manual; a test in `npm run check` fails if it doesn't
