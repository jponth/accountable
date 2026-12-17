# Status

## Current stage: project_delivery built on branch `project_delivery` (`docs/changes/project_delivery/plan.md`, all three phases), automated checks and the Postgres tests passing; next the review, then the hand checks on the shared app after the merge

## Run it

- Install once: `npm install` (needs Node 24+, `uv`, and Google Chrome for the end-to-end tests)
- Start: `npm run dev`, then open http://localhost:5173. With `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env` it uses Supabase and real sign-in; without them it runs in local mode on `data/accountable.db`, signing in as `alex@example.com` or `sam@example.com` with the password `local-only`. Force local mode with `ACCOUNTABLE_LOCAL=1 npm run dev`
- Run the built app as Render does: `npm start` (port 8000)
- Reset the local file to the sample data: `npm run seed` (never touches Supabase)
- Check everything: `npm run check` (lint, type checks, secrets scan, then `npm test`); `npm run check:quick` skips the end-to-end tests; `npm run format` fixes formatting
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

## Checks added (2026-12-14, branch `harness`)

`npm run check`, `npm run check:quick` and `npm run format`, documented in AGENTS.md. `npm run check` passes with exit 0: lint clean, `tsc` and `ty` clean, no leaks, 134 backend tests (98% coverage), 119 frontend unit tests (93% lines, 86% branches), 40 end-to-end tests.

Config: `frontend/eslint.config.js`, `.prettierrc.json` (print width 100, matching ruff), `.prettierignore`, `.gitleaks.toml`, and ruff, coverage and ty settings in `pyproject.toml`. Frontend coverage counts every file in `src/` except tests, test helpers and `main.tsx`. Lint skips `course/`, `community_contributions/` and `docs/`; gitleaks scans everything.

What the checks found, and the fixes (no rule was loosened):
- Complexity over 15: `seed._seed` (34) split into a `_Seeder` class with one method per step; the seeded data is identical, row for row. `RecordDialog.validate` (18) and `DealForm` (18) split into small functions.
- ty: inserts now return their id with `RETURNING` instead of `inserted_primary_key`, which can be None; two wrong return types in `rules.py`; `schemas._optional` built types at runtime, now plain `Annotated` aliases.
- React Hooks: the revenue chart's month tick was a component created during render; now defined once.
- jsx-a11y: the dashboard's figure tooltips were focusable `<span>`s, now buttons whose name starts with the visible figure ("$30K ($30,000)"), which also fixed an axe label-in-name issue. Search results can take focus from a screen reader, and Enter chooses one.
- Prettier reformatted the frontend and e2e code once.
- Frontend coverage was 44%. New unit tests for every screen (`App`, Organizations, Contacts, Deals, Dashboard, Pipeline including keyboard drag), the API client, and failure toasts. Shared typed fixtures in `src/test/fixtures.ts`. `docs/trace_matrix.md` lists them.

`react-hooks/incompatible-library` is off (agreed with the user): it only matters with the React Compiler, which this project doesn't use. ESLint now fails on any warning.

## Hooks added (2026-12-14, branch `harness`)

- lefthook pre-commit (`lefthook.yml`): Prettier and `ruff format` on the staged files (re-staged), then `npm run lint`, `npm run typecheck` and `gitleaks git --pre-commit --staged`. `npm install` installs it through the `prepare` script
- Claude Code Stop hook (`.claude/hooks/check-on-stop.mjs`): runs `npm run check:quick` if the working tree has changes; on failure it blocks the stop with the last 80 lines of output. When `stop_hook_active` is set it lets the stop through, so it blocks at most once in a row
- Claude Code PreToolUse hook (`.claude/hooks/protect-env.mjs`): blocks Edit, Write and NotebookEdit on any file named `.env`, and shell commands that redirect into, edit in place, move, copy or delete it. `.env.example` is allowed

## CI added (2026-12-14, branch `harness`)

- `.github/workflows/ci.yml`: one job, `check`, on every push to any branch. It installs gitleaks 8.30.1 and scans the history and working tree first, then installs Node 26 and uv (setup-uv v10.4.2, latest uv) and runs `npm run check`, using the runner's Google Chrome. On failure it uploads `playwright-report/` and `test-results/`. No secrets
- `playwright.config.ts` adds an HTML reporter when `CI` is set, so there is a report to upload

## Dark mode (2026-12-14, branch `dark-mode`)

Built following `docs/changes/dark-mode/plan.md`, Phases 0 to 5:
- Tokens: `tokens.css` has a `:root[data-theme="dark"]` block with every dark value from COL-01, black shadows and scrim, and `color-scheme: dark`. `--on-dark` is now `--on-strong`. New tokens `on-bright`, `primary-hover`, `tooltip` and `on-tooltip`, all in the COL-01 table. Light `info-text` (links) is darker, `#0C7497` instead of `#0E7A9E`, so it meets 4.5:1 on every light background. No color is written outside `tokens.css`.
- Mode: `lib/theme.ts` (key `accountable-theme`), `lib/useTheme.ts`, and an inline script at the top of `index.html` that sets `data-theme` before the page draws. `ThemeToggle` sits after "New deal" in the top bar.
- Charts read their colors from the tokens through `useChartColors()` and read them again when the mode changes. The Sonner `Toaster` gets the mode, and toasts sit on `panel` with `ink` text.
- Light mode compared pixel by pixel with screenshots taken before any change: identical apart from the top bar, where the search box and "New deal" move left to make room for the toggle.
- Every screen, dialog, menu and state walked through in dark mode (Phase 4); nothing needed fixing beyond the tokens.
- Screenshots: `docs/changes/dark-mode/` (dashboard and pipeline, light and dark).

Tests: new `tokens.test.ts`, `theme.test.ts`, `ThemeToggle.test.tsx`, `chartTheme.test.ts`, `e2e/theme.spec.ts`, one more test in `App.test.tsx`, and axe in `a11y.spec.ts` now runs in both modes. `npm run check` passes: 134 backend, 145 frontend unit (92% statements, 86% branches), 52 end-to-end. `docs/trace_matrix.md` adds APP-03, APP-04, APP-05, APP-06, COL-05, COL-06, COL-07: 119 requirements, 97 proved by automated tests, 22 checked by hand.

Choices made during Build:
- Chart and figure tooltips were Midnight with white text, drawn from `ink` and `on-dark`. In dark mode that would have made them Sea Mist, but COL-07 asks for `panel` with `ink`. The new `tooltip` and `on-tooltip` tokens keep the light look and give COL-07 in dark.
- Sonner keeps its own thin border color on toasts (a neutral grey in each mode). Changing it would change light mode slightly.

Review of `dark-mode` against `main` (2026-12-14, using `docs/REVIEW.md`). No Important findings. Found: light `info-text` under 4.5:1 with the shortfall listed as expected in `tokens.test.ts`; the stage `onColor` field changed but never read; `plan.md` missing the `tooltip` tokens and still listing `ChartTooltip.tsx`; `on-strong` on `primary-text` untested. The user chose to darken `info-text`.

Review fixes (`npm run check` passes with exit 0):
- Light `info-text` was under 4.5:1 on `page` (4.41), `hover` (4.25), `late-tint` (4.29) and `info-tint` (4.28), from before dark mode. Now `#0C7497`: 4.61 at worst (`hover`). `tokens.test.ts` no longer lists exceptions. Links are a touch darker in light mode, the one intended change to it.
- The stage `onColor` field was never read (stage colors carry no text), so it is gone, with the `on-deep` token that only it used. COL-05 says so.
- `tokens.test.ts` also checks `on-strong` on `primary-text` (checked checkboxes).
- `plan.md` now lists the `tooltip` tokens and the `info-text` change.

Harness improved (`docs/IMPROVE.md`), for the two mistakes that happened in both the `mvp` and `dark-mode` reviews:
- Docs fell behind Build (mvp finding 4, dark-mode `plan.md`): AGENTS.md now says to update `plan.md` and `docs/spec.md` in the same step as a departure.
- A spec claim had no test (mvp finding 5, dark-mode `on-strong` pair): `docs/REVIEW.md` has a Proof pass, which also treats a test that expects known failures as a finding.
- `docs/IMPROVE.md` now says to compare with earlier reviews in STATUS.md and to note harness changes here.

Subagents (branch `subagents`, harness only, no app change):
- `.claude/agents/reviewer.md`: reviews the branch against `main` with `docs/REVIEW.md`, reports findings by severity. Read, Grep, Glob and read-only Bash; runs on Sonnet. A PreToolUse hook in its frontmatter, `.claude/hooks/reviewer-readonly.mjs`, blocks any Bash command not on a read-only list (git diff, log, show and the like, grep, ls, cat), plus writing redirects and `$(...)`. It applies to the reviewer only.
- `.claude/agents/ui-check.md`: opens each screen of the running app with the Playwright MCP server, in light and dark mode, screenshots into `.playwright-mcp/` and checks them against the brand skill and `docs/spec.md`. No edit or shell tools; runs on Sonnet. A PreToolUse hook in its frontmatter, `.claude/hooks/ui-check-files.mjs`, blocks any Playwright tool call whose `filename` isn't `.playwright-mcp/<name>` (changed on `multi-user`, see below).
- `AGENTS.md` has a Subagents section: an agent's limits are enforced by a hook, not just its prompt, and every tool that can write files (Bash, MCP tools with a filename) needs one. Answers a mistake made twice on this branch: an agent's limits left to its prompt, with a write path (Playwright's screenshot filename) left unguarded.

Quicker CI (harness only, no app change):
- `.github/workflows/ci.yml` runs `npm run check:quick` instead of `npm run check`, so CI leaves out the end-to-end tests, which took most of each run. They still run in `npm run check` on your computer, which is now their only run, so run it before every merge.
- Taken out with them: the step that uploaded the Playwright report on failure, and the comment about the runner's Google Chrome. `playwright.config.ts` no longer adds an HTML reporter when `CI` is set, since that report existed only for the upload.
- `AGENTS.md` and `docs/TECH_STACK.md` describe CI as it is now. `docs/spec.md` doesn't mention CI, so it needed no change.

Spec split (branch `multi-user`, docs only, before Design):
- `docs/spec.md` is now a short summary of the product with an index. The detail moved, word for word, into one file per area in `docs/specs/`: records, organizations, contacts, deals, activities, pipeline, dashboard, search, app-shell, tables-and-forms, sample-data, non-functional and design. Each decision keeps its number and sits in its area file. No requirement changed.
- `AGENTS.md`: read `docs/spec.md` first, then only the area files the change touches. A change keeps every area file it affects up to date, and `docs/spec.md` when the summary or index changes.
- `docs/REVIEW.md`: the two spec passes cover the area files and check the index matches where each ID lives. The reviewer and ui-check agents, `docs/trace_matrix.md` and `docs/TECH_STACK.md` point at the area files.
- One line of test code changed: `frontend/src/styles/tokens.test.ts` reads the COL-01 table from `docs/specs/design.md` instead of `docs/spec.md`, so it still checks `tokens.css` against the spec.

multi-user Design, spec (docs only):
- New area file `docs/specs/accounts.md`: sign-in, signing out, the API refusing without a token, who added and changed each record, local mode (AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06, AUTH-07, AUTH-08, AUTH-09, AUTH-10, AUTH-11, AUTH-12, AUTH-13, REC-07, decisions 15, 16, 17, 18).
- Changed: APP-01, APP-03, APP-04, APP-05, APP-06 and decisions 12, 14 (theme in the user menu, System as default); new APP-07, APP-08, APP-09 (user menu). SRCH-06 and decision 19 (case-insensitive search, same on both databases). REC-01 and new RULE-16 (created_by, updated_by). TL-02, DASH-12 (who added it). SEED-01, new SEED-13. NFR-01, NFR-02, new NFR-06, NFR-07, NFR-08, NFR-09, NFR-10, NFR-11 and decision 20 (Render, settings, local mode for checks). LAY-01, LAY-05, new LAY-07, LAY-08 (top bar, sign-in screen, user menu). `docs/spec.md` summary and index.

multi-user Design, plan (docs only): `docs/changes/multi-user/plan.md`, with seven parts (A backend platform, B backend records, C frontend sign-in, D user menu, E who added it, F search, G running and deploying) and three phases. New dependencies proposed: alembic, psycopg, pyjwt, /supabase-js. AUTH-08 now names the three routes that answer without a token (health, sign-in settings, local sign-in), which the plan needs. Slowest unit tests today: 0.39s frontend, 0.15s backend.

multi-user Build (2026-12-15), following `docs/changes/multi-user/plan.md`:
- Phase 1, sign-in and the database: `settings.py` (local or Supabase mode, all three settings or none, refused on Render), Alembic migrations `0001` (the MVP schema) and `0002` (users, `created_by`, `updated_by`, existing rows credited to Sample data), `auth.py` (`current_user` on every record route, Supabase JWKS or local tokens, the `users` table), `routers/auth.py`, FastAPI serving `frontend/dist`. Every rule stamps who did it (RULE-16), and reads return the names. Frontend: `api/auth.ts` (supabase-js or local sign-in), the token on every request, a 401 back to sign-in, the sign-in screen, the Local mode tag, "Added by" on detail pages, timelines and recent activity. Playwright runs in local mode, signed in as Alex through `e2e/global-setup.ts`. `render.yaml`, `npm run build`, `npm start`, `ACCOUNTABLE_LOCAL=1` in CI, ui-check signs in as Alex only.
- Phase 2, search: `lower(column) LIKE lower(pattern)` on both databases, with SQLite's `lower()` replaced by Python's, so "zoë" finds "ZOË PARK" on either.
- Phase 3, the user menu: Light, Dark or System (the default, following the device live), the initials button with name, email, theme and Sign out. `ThemeToggle` is gone.

Tests: `npm run check` passes with exit 0: 199 backend (98% coverage; 4 Postgres search tests skipped without a Postgres), 186 frontend unit (92.6% statements, 86.4% branches), 73 end-to-end. `docs/trace_matrix.md`: 147 requirements, 123 proved by automated tests, 24 by hand only, no gaps.

NFR-11, slowest unit tests: backend 0.12s (`test_seed_is_deterministic_and_reset_restores`), frontend 0.38s (`GlobalSearch.test.tsx`).

Choices made during Build (each in `plan.md` under "Departures during Build"):
- The dashboard's monthly series used SQLite's `strftime`, which Postgres doesn't have; it now groups by `extract()`, which works on both. Found by reading the queries for Postgres-only gaps (plan risk 6).
- A fresh checkout without `data/` would have failed to start; `get_engine` now makes the folder.
- The user menu draws the initials with CSS and is non-modal and not portalled, so axe passes (label in name, landmarks, no `aria-hidden` over the focused button) with APP-07's exact label.
- "Changed by" also shows when someone else changed it in the same second as it was added.
- `npm start` uses port 8000; Render's start command passes `$PORT`.
- `.gitleaks.toml` allows the git-ignored `playwright/.auth/` (test tokens) and `frontend/dist/` (a false positive in minified supabase-js).
- `npm run seed` resets the local file even when `.env` names Supabase, rather than refusing.

Still to do by hand (the lead, with the real `.env`; not done in this session because `npm run dev` with `.env` migrates the shared Supabase database):
- Supabase's project uses asymmetric JWT signing keys (plan risk 2), or JWKS checking fails.
- `npm run dev` and `npm start` sign in against Supabase (NFR-01, NFR-09). Through the Supabase MCP server, read-only: the tables, `alembic_version` at `0002`, the sample data loaded once, the signed-in person in `users`, no empty `created_by`.
- `npm run check` with `.env` present and renamed, with no requests in Supabase's logs (NFR-10, success criterion 1).
- A search by hand on the Supabase-backed app. (The Postgres tests themselves now run with `npm run test:postgres`.)
- In the Supabase dashboard, Authentication settings: "Allow new users to sign up" and "Allow anonymous sign-ins" are both off (AUTH-14, decision 16).
- Set up Render from `render.yaml`, enter the three settings, sign in at the onrender.com address (NFR-06, NFR-07, NFR-08, success criterion 6); one screen and one save under a second once awake (NFR-02). If Render's Python runtime has no Node, see plan risk 3.
- ui-check on the sign-in screen and the open user menu in both modes (LAY-07, LAY-08), and System switching on a real device.

multi-user fixes after ui-check (2026-12-15). ui-check found three problems, all fixed (see "Departures during Build" in `plan.md`):
- An overdue follow-up showed in the upcoming style on timelines (TL-02, RULE-08). The backend now sends `follow_up_overdue` with every activity, and the timeline shows "Follow up <date>, overdue" in `alert-text`. New tests: `test_timeline_marks_overdue_follow_ups` (backend), and an overdue case in `Timeline.test.tsx`.
- The top bar ran past the right edge at about 1200px wide (FEEL-01, LAY-01). It now stays on one line down to 1024px, measured in the browser at 1024, 1100, 1101, 1181, 1200, 1261, 1280 and 1440px with no overflow.
- ui-check's screenshots landed in the project root: Playwright MCP saves explicitly named files relative to the root. The hook now only allows `.playwright-mcp/<name>` (tested with allowed and blocked names), and `.mcp.json` sets `--output-dir .playwright-mcp`. `.mcp.json` changes take effect after Claude Code restarts.
- Not fixed, minor: search keeps its text after Esc; "crm" in sample deal names; spacing around "·" on the deal header.

multi-user fixes after the branch review (2026-12-15). The reviewer's four code findings, all fixed (see "Departures during Build" in `plan.md`):
- Sign-up through Supabase's API: anonymous tokens are refused (new AUTH-14), and decision 16 now requires the Supabase project's sign-up and anonymous sign-in settings to be off. That setting is a new hand check.
- Unreachable signing keys signed everyone out: now a 503, the browser retries and keeps its session (new AUTH-15), and the keys are fetched at startup.
- Supabase's transaction pooler: no prepared statements on Postgres. Reproduced and fixed against PgBouncer in transaction mode.
- Postgres tests: new opt-in `test_postgres.py`. It and `test_search_postgres.py` ran on Postgres 17 in Docker, directly and through the pooler: 7 passed. SRCH-06 now reads "manual" in the trace matrix, since neither runs in `npm run check`.
- Still open from the review: the Supabase and Render hand checks (plan Phase 1 step 4), now including the sign-up settings.

Review of `multi-user` against `main` (2026-12-15, reviewer agent with `docs/REVIEW.md`), with the kind of mistake each one is, to spot repeats:

Important, all fixed (above):
1. Anyone could sign up through Supabase's API with the public key and get in. *Kind: relied on an outside service's defaults.*
2. A failed fetch of Supabase's signing keys was a 401, so everyone was signed out. *Kind: a failed outside call handled as something else.*
3. psycopg's prepared statements break on Supabase's transaction pooler. *Kind: works locally, breaks where it's deployed.*
4. Nothing ran on Postgres, but the trace matrix said `test_search_postgres.py` proved SRCH-06. *Kind: a claim without real proof.*
5. The Supabase and Render hand checks aren't done. Still open.

Nits, not fixed:
- Local mode starts wherever `RENDER` isn't set, with the public password (`settings.py`). *Kind: works locally, breaks where it's deployed.*
- `users.name` over 200 characters fails on Postgres only, a 500 on every request for that person. *Kind: works locally, breaks where it's deployed.*
- If `/api/auth/config` fails, a Supabase deployment shows the local sign-in; if `/api/auth/me` can't be reached during sign-in, it now says so, but the config call has no retry.
- `.mcp.json` used `@playwright/mcp@latest` (pinned since, below).
- The ui-check hook only looks at `filename`.

Also found on this change: ui-check found an overdue follow-up in the upcoming style on timelines (the rule worked out in the dashboard's route rather than in `queries.py`), the top bar running past the edge at about 1200px (*kind: a claim without real proof*, FEEL-01's 1024px had no test), and its screenshots in the project root (*kind: Playwright wrote where nobody expected*). The checks caught one formatting slip; no corrections from the user.

Harness improved (`docs/IMPROVE.md`, 2026-12-15), for the three mistakes that repeated:
- A claim without real proof (mvp finding 5, dark-mode `on-strong`, and on this change SRCH-06 and FEEL-01): `backend/tests/test_trace_matrix.py` fails when a trace-matrix row names a test that `npm run check` skips without also saying manual (it fails on SRCH-06's old wording). `e2e/smoke.spec.ts` checks the top bar stays on one line inside the page at 1024, 1100, 1181, 1261 and 1440px (it fails with the old 1180px breakpoint); FEEL-01 and LAY-01 now cite it. `docs/REVIEW.md`'s Proof pass says a skipped test isn't proof, and the reviewer agent checks that `npm run check` runs the tests it names.
- Works locally, breaks where it's deployed (`strftime` during Build, prepared statements, open sign-ups, `users.name` length): a new pass in `docs/REVIEW.md`, "Runs where it's deployed", also in the reviewer agent's list. `npm run test:postgres` (`scripts/test-postgres.mjs`) runs the Postgres tests in a throwaway Docker container and removes it, with a time limit on every Docker call; AGENTS.md says to run it before merging a change to the database, queries, migrations or sign-in. Ran on 2026-12-15: 7 passed.
- Playwright wrote where nobody expected (the subagents branch's unguarded screenshot filename, then this change's screenshots in the root): AGENTS.md now says to run the real tool once after testing a hook, and to pin any MCP server a hook relies on. `.mcp.json` pins `@playwright/mcp@0.0.87`, the version the hook was checked against.
- Out of date and removed: the old description of the ui-check hook here, and the Postgres search run in the hand-check list.
- `docs/IMPROVE.md`: findings are recorded with their kind, so repeats match by kind; ui-check's findings count; a new check must fail on the old mistake once before it's relied on; done items come off the to-do lists. Answers this round, where the repeats only showed up once the mistakes were grouped by kind.

Independent review of `multi-user` (2026-12-15, `docs/INDEPENDENT_REVIEW.md`, against `dc3cfeb`). Seven Important findings, all fixed, with their kinds:
1. Supabase's Data API could reach the tables, depending on the project's defaults. *Kind: relied on an outside service's defaults* (second time, after open sign-ups). Fixed: migration `0004` (row-level security, no grants for the browser roles, now or later), AUTH-08.
2. Signing out or in as someone else in one tab left another tab showing the old person, and its saves went out under the new person's token. *Kind: new; one session shared by tabs.* Fixed: tabs follow each other, and a request under a changed session is never sent (new AUTH-16).
3. A large deal overflowed a 32-bit integer on Postgres during a save, and values over 2,147,483,647 passed validation. *Kind: works locally, breaks where it's deployed* (again). Fixed: the multiplication is widened and a value is capped at $1,000,000,000 (REC-04).
4. A name or email over the column width failed every request on Postgres. *Kind: works locally, breaks where it's deployed* (it was a nit in the first review, not fixed then). Fixed: migration `0003`, `Text` columns.
5. Malformed JSON from Supabase's keys endpoint crashed startup or became a 401. *Kind: a failed outside call handled as something else* (second time, after the 401 for unreachable keys). Fixed: key retrieval apart from token checks, AUTH-15.
6. The e2e console check let through any 401, so NFR-05's "every e2e spec" proved less than it said. *Kind: a claim without real proof* (again). Fixed: only named requests, NFR-05 updated, `console-check.spec.ts`.
7. Two comments used ID ranges. *Kind: a rule in AGENTS.md broken by hand.* Fixed.

Each new test was made to fail on the old code once (keys handling narrowed back, the storage listener off, unrelated console errors injected), then the code put back. `npm run test:postgres` ran the Postgres tests, including the new browser-role, long-name and billion-dollar ones. Still by hand: the Data API check on the live project (plan, "Checked by hand").

Spec for `project_delivery` (2026-12-16): intent refined with the user (`docs/changes/project_delivery/intent.md`). New area file `docs/specs/deliveries.md` (REC-08, REC-09, REC-10, RULE-17, RULE-18, RULE-19, RULE-20, RULE-21, RULE-22, RULE-23, RULE-24, RULE-25, RULE-26, DLV-01, DLV-02, DLV-03, DLV-04, DLV-05, DLV-06, DLV-07, DLV-08, DLV-09, DLV-10, decisions 21, 22, 23, 24); updated `docs/spec.md`, `records.md`, `deals.md` (DEAL-04), `app-shell.md` (APP-01, six sections), `accounts.md` (AUTH-10, AUTH-11), `tables-and-forms.md`, `sample-data.md` (SEED-13, SEED-14) and `design.md` (LAY-01, COL-08, LAY-09, no new tokens). Plan written (`docs/changes/project_delivery/plan.md`, 2026-12-16): three phases (backend; the Deals screen; the Deliveries tab), seven parts. While planning, DEAL-04 gained "Assign project manager", "Change project manager" and "Add update" on the deal's page, because the plan's phase 2 puts them there, and decision 23 now says an inactive deal's delivery can't be changed. Next: approve the plan, then Build phase 1.

Build `project_delivery` phase 1, part A, the package split (2026-12-16): `rules.py` and `schemas.py` are now packages, one file per record, with `__init__.py` re-exporting every old name. Move only: the generated `schema.d.ts` is unchanged. Two departures, in `plan.md`: `schemas/` also has `dashboard.py` and `search.py`, and `test_rules.py`'s rollback test patches `insert` in `rules/deals.py`. `npm run check` passes (221 backend, 196 frontend, 78 end-to-end).

Build `project_delivery`, phases 1, 2 and 3 (2026-12-16), built straight through with the commits left to the user:
- Phase 1, backend: the `deliveries`, `delivery_updates` and `delivery_stages` tables and migration `0005` (row-level security on the three tables on Postgres); `rules/deliveries.py`, `schemas/deliveries.py`, the delivery reads in `queries.py` and `routers/deliveries.py`; sample deliveries (SEED-14). The seed was checked at 58 different "today"s: every update after its deal's close date and never in the future, all four statuses each time.
- Phase 2, the deal's Delivery panel (DEAL-04), with the project manager and update dialogs and the stage combobox (`downshift`).
- Phase 3, the Deliveries tab: list and detail pages, `DataTable` search by shown text and row menus, the sixth tab in the top bar.
- Departures, all in `plan.md`'s "Departures during Build": `has_delivery` on the deal detail, so an open deal's page doesn't log a 404; `RecordDialog`'s `renderField` and Esc on an open list; `DataTable`'s `afterName`; a refused reactivation shows its reason; the top bar's 1380px step, now in LAY-01.
- ui-check, run on a seeded throwaway database, found the percentage bars never filled and the Stage list was cut off by the dialog's edge; both fixed, with end-to-end checks that failed before the fix, plus the deal panel's indented figure (see `plan.md`). It also noted, not changed: the date field shows the browser's own date format, the search placeholder is cut short at 1024px, and one sample deal is named "Northwind crm rollout".
- Checks: `npm run check` passes (266 backend, 245 frontend, 91 end-to-end). `npm run test:postgres` passed twice, at the end of phase 1 and of phase 3 (13 tests, including row-level security on every table, ties on one date and accented stage names); the row-level security test was made to fail once with `0005`'s lock-down taken out. `docs/trace_matrix.md` has rows for every new ID (177 requirements, 0 gaps), and `docs/TECH_STACK.md` describes the packages, tables and routes.

Sample deliveries and a second ui-check (2026-12-17):
- The shared Supabase database was seeded before deliveries existed, so its won deals had none (the seed only runs on an empty database). Added by hand, as "Sample data", for the 13 won deals without one: 4 Not started, 2 Started, 5 Work in progress (10% to 90%), 2 Completed. The 2 deliveries added through the app were left alone.
- ui-check, signed in, every page in both modes: nothing broken. The one finding from this change: the local seed's Work in progress deliveries only reached 31%, because each took a random 1 to 4 updates. Fixed: the count is now spread from 1 to 4 by age, so the list shows low and high percentages (SEED-14 in `sample-data.md` and `plan.md` updated; `test_seed.py` checks that 1 and 4 both appear). Noted, not changed, because they come from before this change: phone numbers wrap mid-number in the Contacts table at 1200px, and some sample deals share a name.
- Checks: `npm run check` passes (266 backend, 245 frontend, 91 end-to-end).

## Next

- Phase 8 hand-over: walk through every section in a real browser against the mockups (success criterion 11).
- Decide whether RULE-13 should keep a won or lost deal's timeline visible after its organization (and so its main contact) is deactivated (see the review above).

## Ideas for later

- Bug: the flag to show deleted deals is not visible in the Pipeline panel.
- Feature: for won deals, track payments received (the rest of this idea is in `project_delivery`).
