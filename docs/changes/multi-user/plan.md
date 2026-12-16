# Plan: sign-in, search and a user menu

Builds `docs/changes/multi-user/intent.md`. What the product does is in `docs/spec.md` and the area files it touches: `docs/specs/accounts.md` (new), `app-shell.md`, `search.md`, `records.md`, `activities.md`, `dashboard.md`, `sample-data.md`, `non-functional.md` and `design.md`.

## The approach in short

- **One way to sign in, two ways to check it.** The backend has one dependency, `current_user`, that every `/api` route except three uses (AUTH-08). With the Supabase settings, it checks a Supabase token against the project's public signing keys (JWKS). In local mode (decision 18), it checks a token the backend signed itself for one of the two test users. Either way it returns a user and records them in `users` (decision 17).
- **Local mode is the default for tests.** `ACCOUNTABLE_LOCAL=1` forces local mode and makes the backend ignore `.env` and the three settings. pytest sets it in `conftest.py` and Playwright sets it for its servers, so `npm run check` never reads `.env` or reaches Supabase (NFR-10). On Render, where Render sets `RENDER`, the app refuses to start in local mode (NFR-07).
- **`.env` is read by the backend.** `settings.py` reads `.env` at the repo root, if there is one, with a short parser for `KEY=value` lines. `uv run --env-file` fails when the file is missing, and `python-dotenv` would be a dependency for ten lines of code.
- **Migrations with Alembic.** Migrations replace `create_all` at startup. `0001` is today's schema. A local SQLite file made before this change has tables but no version, so it's stamped `0001` and not rebuilt. `0002` adds `users` and `created_by` and `updated_by`, and fills both columns with the "Sample data" user for rows that already exist, so local data survives. After migrating, the app seeds only if there are no organizations (SEED-01).
- **The frontend asks the backend which mode it's in.** `GET /api/auth/config` returns `{mode: "local"}`, or `{mode: "supabase", url, publishable_key}`. The browser then signs in through supabase-js, or through `POST /api/auth/local/sign-in`. `api/client.ts` adds the token to every request. On a 401 it clears the session and the cached data, and shows the sign-in screen.
- **Who added it.** Every rules function takes the acting user's id and stamps `created_by` and `updated_by` (RULE-16). Reads join `users` to return `created_by_name` and `updated_by_name`.
- **Search folds case itself.** On SQLite, `db.py` replaces the built-in `lower()` with Python's `str.lower` on every connection. Search then uses `lower(column) LIKE lower(pattern)` on both databases instead of `ilike`, so accented letters fold the same way on each (decision 19).
- **One web service.** In production, FastAPI serves `frontend/dist` and sends `index.html` for any path that isn't `/api`. `npm start` builds the frontend and runs it that way on this computer (NFR-09). `render.yaml` runs the same commands on Render.

### New dependencies

| Package | Where | Why |
|---|---|---|
| `alembic` | backend | Migrations on Postgres and SQLite. TECH_STACK already names it for this step. Writing migrations by hand would mean our own version table and ordering. |
| `psycopg[binary]` | backend | SQLAlchemy needs a driver to reach Postgres. Version 3, binary wheels, so it needs nothing installed on Render. |
| `pyjwt[crypto]` | backend | Checks Supabase's signed tokens against its JWKS, locally, with no network call per request (NFR-02). It also signs and checks the local-mode tokens. Doing this by hand means hand-rolled crypto. |
| `@supabase/supabase-js` | frontend | Signs in, stores the session, and renews it before it expires (AUTH-05). By hand, that's the token refresh timing and storage, which is easy to get subtly wrong. |

## Files that change

Grouped by part. Each part owns its files, so parts can be built by different agents at the same time once their phase starts. No file appears in two parts. A part may import from another part's files but never edits them. Where one part needs something from another, the interface is written here so neither has to wait to guess it.

The shared docs (`docs/spec.md`, `docs/specs/*.md`, `docs/trace_matrix.md`, `docs/STATUS.md`, `docs/TECH_STACK.md` and this plan) belong to the lead, the agent or person running the change, not to any part. A part that departs from the plan reports it, and the lead updates the docs in the same step.

### Part A: backend platform (settings, database, sign-in, serving)

| File | Change |
|---|---|
| `backend/app/settings.py` (new) | Reads `.env` at the repo root unless `ACCOUNTABLE_LOCAL=1`. Gives `mode` (`local` or `supabase`), `database_url`, `supabase_url` and `publishable_key`. Takes all three settings or none, and names any that are missing (NFR-08). Refuses local mode when `RENDER` is set (NFR-07). Turns `postgresql://` into `postgresql+psycopg://`. |
| `backend/app/db.py` | Engine from `settings.database_url`, or the SQLite path as now. New `users` table (REC-07). `created_by` and `updated_by` on all four record tables (REC-01). On SQLite, overrides `lower()` with `str.lower` on connect (decision 19). `run_migrations(engine)` replaces `is_new_database` and `create_all` at startup. `create_all` stays for the unit tests. `SAMPLE_USER_ID = "sample-data"`. |
| `backend/alembic.ini`, `backend/migrations/env.py`, `backend/migrations/versions/0001_mvp.py`, `backend/migrations/versions/0002_users.py` (new) | Migrations as above. `env.py` takes its URL from `settings`, and uses batch mode on SQLite. |
| `backend/app/auth.py` (new) | `current_user` dependency: reads `Authorization: Bearer`, checks it (Supabase JWKS through `PyJWKClient`, cached, or the local key), upserts `users` (writing only when the name or email changed, or once an hour for `last_seen_at`), and returns `User(id, name, email)`. The name comes from `user_metadata.display_name`, otherwise the email (decision 16). Also local-mode helpers: the two test users (AUTH-12), signing tokens with a key kept in `data/local-auth.key` (made on first use, git-ignored), and checking passwords. |
| `backend/app/routers/auth.py` (new) | `GET /api/auth/config`, `POST /api/auth/local/sign-in` (local mode only, 404 otherwise; wrong details give 401 "Email or password is wrong."), `GET /api/auth/me`. |
| `backend/app/main.py` | Lifespan: `run_migrations`, then seed if there are no organizations. Includes every record router with `dependencies=[Depends(current_user)]`. Leaves out `health`, `auth/config` and `auth/local/sign-in` (AUTH-08). Serves `frontend/dist` with an `index.html` fallback when that folder exists. |
| `pyproject.toml`, `uv.lock` | `alembic`, `psycopg[binary]`, `pyjwt[crypto]`. |
| `.gitignore` | `data/local-auth.key` (already covered if `data/` is ignored; check). |
| `backend/tests/conftest.py` | Sets `ACCOUNTABLE_LOCAL=1` before the app is imported. `client` sends a token for Alex by default. A `client_as(user)` fixture, and an `anon_client` with no token. `Factory` passes Alex's id to the rules as `user_id=`. |
| `backend/tests/test_settings.py`, `test_auth.py`, `test_migrations.py`, `test_serving.py` (new) | See Proof. |
| `backend/tests/test_db.py`, `test_speed.py` | The new columns and table. Speed through the signed-in client. |

Interface for part B: `from backend.app.auth import User, current_user`. Routers that need the user add `user: User = Depends(current_user)`. FastAPI caches a dependency per request, so the check runs once.

### Part B: backend records and who added them

| File | Change |
|---|---|
| `backend/app/rules.py` | Every create, update, move, deactivate, reactivate and log function takes `user_id: str` and stamps `created_by` and `updated_by` (RULE-16). Includes the stage-change entry (RULE-02), the contact won to customer (RULE-03) and the cascade (RULE-11, RULE-14). |
| `backend/app/schemas.py` | `created_by_name`, `updated_by_name` and `created_at`, `updated_at` on organization, contact, deal and activity reads. `User` and `AuthConfig` response models, which part A's router uses. |
| `backend/app/routers/common.py`, `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py` | Pass `user.id` to the rules. Join `users` twice (added by, changed by) on detail reads, timelines and recent activity. |
| `backend/app/queries.py` | Only if the joins belong with the shared read definitions (a `with_people()` helper). |
| `backend/app/seed.py` | Adds the "Sample data" user and stamps every sample record and activity with it (SEED-13). `reset` keeps the `users` rows of real people. Refuses to run against Postgres, so `npm run seed` never touches Supabase (SEED-01). |
| `backend/tests/test_rules.py`, `test_api_organizations.py`, `test_api_contacts.py`, `test_api_deals.py`, `test_api_activities.py`, `test_dashboard.py`, `test_seed.py` | Updated calls, plus the new tests in Proof. |
| `backend/tests/test_who.py` (new) | See Proof. |
| `frontend/src/api/schema.d.ts` | Regenerated by `npm run gen:types` once parts A and B are in. Part B owns the regeneration. |

### Part C: frontend sign-in

| File | Change |
|---|---|
| `frontend/package.json`, `package-lock.json` | `@supabase/supabase-js`. |
| `frontend/src/api/auth.ts` (new) | Loads `/api/auth/config`. `signIn(email, password)`, `signOut()`, `getToken()`, `useSession()` (the signed-in `User`, or null, or loading). Works in either mode: supabase-js in Supabase mode, and the local endpoint plus a token in `localStorage` in local mode. `signOut` also clears the TanStack Query cache (AUTH-07). |
| `frontend/src/api/client.ts` | Adds `Authorization` from `getToken()`. A 401 calls the session's `expired()` (AUTH-06) and throws as now. |
| `frontend/src/api/types.ts` | Short names for `User`, `AuthConfig`. |
| `frontend/src/App.tsx` | While the session loads, a blank page in the right mode. Signed out, `SignInPage` at the current URL (AUTH-01). Signed in, the app as now. The query client moves to a module that `auth.ts` can clear. |
| `frontend/src/pages/SignIn/SignInPage.tsx`, `SignIn.module.css` (new) | AUTH-02, AUTH-03, AUTH-04, AUTH-13 on this screen, LAY-07. |
| `frontend/src/components/LocalModeTag.tsx` (new) | The "Local mode" tag (AUTH-13, LAY-01). The sign-in page uses it here, and part D places it in the top bar. |
| `frontend/src/test/render.tsx` | Wraps pages in a signed-in session, so existing page tests stay as they are. |
| `frontend/src/App.test.tsx`, `api/client.test.ts`, `api/auth.test.ts` (new), `pages/SignIn/SignInPage.test.tsx` (new) | See Proof. |
| `e2e/auth.spec.ts` (new) | See Proof. |

Interface for part D: `useSession()` gives `{ user: { name, email } }`, and `signOut()` returns a promise. `LocalModeTag` takes no props and renders nothing outside local mode.

### Part D: user menu and theme

| File | Change |
|---|---|
| `frontend/src/lib/theme.ts` | `ThemeChoice = "light" \| "dark" \| "system"`. Default `system` (decision 14). `resolvedTheme()` reads `matchMedia("(prefers-color-scheme: dark)")` on System and listens to it (APP-04). A stored `"light"` or `"dark"` from before keeps working. |
| `frontend/src/lib/useTheme.ts` | Returns `{ choice, theme, setChoice }`. `theme` is the resolved light or dark, so `App.tsx`'s `Toaster` keeps working with no change. |
| `frontend/index.html` | The inline script resolves System before the page draws (APP-05). |
| `frontend/src/lib/initials.ts` (new) | APP-08. |
| `frontend/src/components/UserMenu.tsx`, `UserMenu.module.css` (new) | APP-07, APP-09, LAY-08, with Radix `DropdownMenu`, `RadioGroup` and lucide `Sun`, `Moon`, `Monitor`, `LogOut`. |
| `frontend/src/components/TopBar.tsx`, `TopBar.module.css` | `UserMenu` replaces `ThemeToggle` (APP-01, LAY-01). `LocalModeTag` beside the wordmark. |
| `frontend/src/components/ThemeToggle.tsx`, `ThemeToggle.test.tsx` | Deleted. |
| `frontend/src/lib/theme.test.ts`, `lib/initials.test.ts` (new), `components/UserMenu.test.tsx` (new) | See Proof. |
| `e2e/theme.spec.ts` | Through the menu, plus System. |
| `e2e/user-menu.spec.ts` (new), `e2e/a11y.spec.ts` | See Proof. `a11y.spec.ts` adds the sign-in screen and the open menu in both modes. |

### Part E: frontend, who added it

| File | Change |
|---|---|
| `frontend/src/components/AddedBy.tsx`, `AddedBy.module.css` (new) | "Added by Jo Smith, Dec 3 · Changed by Sam Lee, Dec 14", and only the first part when nobody has changed it since (AUTH-10, LAY-05). |
| `frontend/src/pages/Organizations/OrganizationDetailPage.tsx`, `pages/Contacts/ContactDetailPage.tsx`, `pages/Deals/DealDetailPage.tsx` | `AddedBy` in the header. |
| `frontend/src/components/Timeline.tsx`, `Timeline.module.css` | Who added each entry (TL-02, AUTH-11). |
| `frontend/src/pages/Dashboard/RecentActivity.tsx`, `Dashboard.module.css` | Who added each row (DASH-12, AUTH-11). |
| `frontend/src/test/fixtures.ts` | The new fields on sample records. |
| `frontend/src/components/AddedBy.test.tsx` (new), `Timeline.test.tsx`, the three `*DetailPage.test.tsx`, `pages/Dashboard/DashboardPage.test.tsx` | See Proof. |
| `e2e/who.spec.ts` (new) | See Proof. |

### Part F: search

| File | Change |
|---|---|
| `backend/app/routers/search.py` | `lower(column) LIKE lower(pattern)` with the same escaping, in place of `ilike` (SRCH-06). Uses `db.py`'s SQLite `lower()` from part A. |
| `backend/tests/test_search.py` | See Proof. |
| `backend/tests/test_search_postgres.py` (new) | Same cases on a real Postgres, run only when `ACCOUNTABLE_TEST_POSTGRES_URL` points at one. Skipped otherwise, and always in CI. |
| `e2e/search.spec.ts` | Case and part-of-a-name cases. |

### Part G: running, deploying and the harness

| File | Change |
|---|---|
| `package.json` (root) | `dev` unchanged (the backend reads `.env` itself). New `build` (frontend build) and `start` (`build`, then uvicorn on `PORT`, default 8000, serving `frontend/dist`) for NFR-09. `seed` unchanged (the seed refuses Postgres). |
| `render.yaml` (new) | One free web service: build installs uv, `uv sync --frozen --no-dev`, `npm ci`, `npm run build`. Start runs uvicorn on `$PORT`. `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are listed with `sync: false`, so Render asks for them and the file holds no values (NFR-08). |
| `playwright.config.ts` | Both servers get `ACCOUNTABLE_LOCAL=1`. A `globalSetup` signs in Alex and Sam once and saves each to a storage state file. Tests run as Alex by default. |
| `e2e/global-setup.ts` (new) | As above, through `POST /api/auth/local/sign-in`. |
| `e2e/fixtures.ts` | `Api` sends Alex's token. A `signedOut` option for tests that need it. An `as(user)` helper. |
| `.claude/agents/ui-check.md` | Start the app with `ACCOUNTABLE_LOCAL=1` (the lead starts it). Sign in as Alex (`alex@example.com`, `local-only`). Check the sign-in screen and the open user menu too. Never sign in with a real account. |
| `.github/workflows/ci.yml` | `ACCOUNTABLE_LOCAL=1` on the job, belt and braces. No secrets. |
| `.gitleaks.toml` | Only if gitleaks flags the local password `local-only` in `auth.py`, with an allow rule for that one line. |
| `README.md` | Not changed. TECH_STACK says it's the course's own guide. |

## Order of work

Each phase ends with `npm run check:quick` passing (and `npm run check` at phases 1, 2 and 3), `docs/trace_matrix.md` and `docs/STATUS.md` updated by the lead, and a commit.

### Phase 1: sign-in and the database

Parts A, B, C, E and G. In order:

1. **A first, alone:** settings, `db.py`, migrations, `auth.py`, `routers/auth.py`, `main.py`, conftest. `rules.py` belongs to B, so A doesn't touch it. A's `Factory` passes Alex's id to the rules as a keyword from the start, and B adds `user_id` to `rules.py` with a temporary default of the sample user, so the routers keep working until B passes the real user. B removes the default when every router passes one.
2. **Then B, C and G side by side.** B needs A's `current_user`, C needs A's auth endpoints, G needs A's `ACCOUNTABLE_LOCAL` and sign-in endpoint. None of them edit each other's files.
3. **Then E,** once B has regenerated `schema.d.ts` with the new fields.
4. **Lead:** `npm run check`. Then by hand with the real `.env`: `npm run dev` signs in against Supabase, and `npm start` too (NFR-09). Check the live database with the Supabase MCP server (read-only): the tables and `alembic_version` are there, the sample data loaded once, and `users` has the signed-in person. Ask the user to set up Render from `render.yaml` and sign in at the onrender.com address (success criterion 6).

The user menu doesn't exist yet in this phase, so the theme stays on the old toggle and signing out is tested through `signOut()` in the unit tests. The end-to-end test for signing out comes in phase 3.

### Phase 2: search

Part F. It only needs A's `lower()` override, so it could start beside phase 1's B. It stays a phase of its own so it's reviewed on its own. The lead runs `test_search_postgres.py` once against a throwaway local Postgres if one is to hand, and checks a search by hand on the Supabase-backed app.

### Phase 3: the user menu

Part D. Then the lead runs `npm run check`, runs ui-check in both modes, and checks the menu and System by hand on a device switching between light and dark.

## Risks

1. **Branch migrations reach the shared database.** With `.env` set, `npm run dev` migrates Supabase at startup, so `0002` lands on the team's data before the merge. In this change Supabase is empty apart from the sample data, so that's tolerable. For later changes, the lead runs unmerged branches in local mode. TECH_STACK will say so.
2. **Supabase's signing keys.** JWKS checking needs the project on asymmetric JWT signing keys, the default for new projects. A project still on the legacy shared secret has an empty JWKS. The fix is a one-time switch in Supabase's dashboard, not a secret in `.env`. The lead checks this before part A's Supabase path is finished.
3. **Render's runtime.** The service needs both Python (uv) and Node (the frontend build). If Render's native Python runtime has no Node, the build installs it, or `render.yaml` moves to a small Dockerfile. Both work on the free plan. Found out at the first deploy.
4. **Cold starts.** The free plan sleeps (decision 20), and migrations plus a seed check run on every wake. Both are quick on a migrated, seeded database, but the first load after sleep can take up to a minute. Supabase's free plan also pauses a project after about a week with no use.
5. **Local mode is a known password.** It's refused on Render (NFR-07), and the "Local mode" tag shows on every screen. A built app run elsewhere without the settings would still accept it. `test_settings.py` proves the Render refusal.
6. **Postgres isn't in the automatic tests.** The tests must not need Supabase, a network or a Postgres server. Postgres behavior is covered by compiling the queries for the Postgres dialect in unit tests, by `test_search_postgres.py` when a Postgres is to hand, and by the phase 1 and 2 checks against Supabase. A Postgres-only difference (a type, a constraint name, a `lower()` edge case such as "ß") could slip through to those checks.
7. **Unit tests under a second each (NFR-11).** The slowest today is 0.39s (`GlobalSearch.test.tsx`) on the frontend and 0.15s on the backend. New risks: running migrations in a test, and making keys for token tests. `test_migrations.py` runs Alembic once per module on one SQLite file. Token tests use one EC key per session. Both suites print their slowest tests (`--durations`, the Vitest JSON report), and any test over 1s fails the phase.
8. **Signing out leaves nothing behind.** Cached queries, the toast queue and any open dialog must go when the session ends, or the next person on the browser sees the last one's data (AUTH-07). The query client is cleared, the app's tree remounts on sign-out, and an e2e test signs Sam in after Alex.
9. **Existing tests depend on signing in.** About 60 backend and 50 end-to-end tests call the API. The signed-in default in `conftest.py`, `render.tsx` and Playwright's storage state keeps them unchanged. New tests check the signed-out case on purpose.
10. **Spec change during planning.** The plan needs three routes open without a token: health (Playwright waits on it), the auth config and local sign-in. AUTH-08 is updated to list them.

## Proof

Each test lists the spec IDs it proves, for `docs/trace_matrix.md`.

### Backend unit tests (pytest, SQLite, local mode)

- `test_settings.py` [NFR-07, NFR-08, NFR-10]: none of the settings means local mode. All three means Supabase mode, with `postgresql://` turned into `postgresql+psycopg://`. One or two of them refuses to start and names the missing ones. `RENDER` set without them refuses. `ACCOUNTABLE_LOCAL=1` ignores a `.env` file holding all three (a temporary file, never the real one).
- `test_auth.py` [AUTH-05, AUTH-08, AUTH-09, AUTH-12, AUTH-14, AUTH-15, REC-07, decision 15, decision 16, decision 17]: an anonymous session's token is refused; unreachable signing keys are a 503 and are fetched at startup.
  - Every record route refuses with no token, a malformed one, an expired one, or one signed with the wrong key: 401, no data in the body. Routes are listed from the app, so a new one is covered automatically.
  - Health, auth config and local sign-in answer without a token.
  - Local sign-in: right details give a token for Alex or Sam. A wrong password or unknown email gives 401 "Email or password is wrong."
  - Supabase mode, with a fake JWKS holding a test EC key and no network: a valid token gives the user. The name comes from `display_name`, else the email. The `users` row is created, and updated when the name changes.
  - A `created_by` or `user_id` in a request body is ignored.
  - In Supabase mode, local sign-in answers 404.
- `test_migrations.py` [REC-01, REC-07, NFR-06, SEED-01]: migrating an empty SQLite file gives the same tables and columns as `metadata`. A file made with the MVP schema and some rows gets stamped, migrated, and keeps its rows, which show as added by "Sample data". Running the migrations twice changes nothing. The startup seeds once and not again. Migrations compile for the Postgres dialect (`alembic upgrade --sql`) with no errors.
- `test_serving.py` [NFR-06]: with a built `index.html` in a temporary folder, `/` and `/deals/5` return it, `/api/unknown` returns a JSON 404, and a missing folder leaves the API working.
- `test_who.py` [RULE-16, REC-01, AUTH-10, AUTH-11]: adding as Alex sets both columns to Alex, and editing as Sam sets `updated_by` to Sam. Each of these, done by Sam, credits Sam: the stage-change entry on a move, the contact made a customer by Won, deactivating an organization (and its cascaded records), and reactivating it. Detail reads, timelines and recent activity return the names.
- `test_seed.py` [SEED-01, SEED-13]: every sample record is added by "Sample data". The seed refuses a Postgres URL. `reset` keeps real users.
- `test_search.py` [SRCH-02, SRCH-03, SRCH-06]: part of a name in any case finds an organization, a contact (by name and by email) and a deal (by name and by its organization). "zoë" finds "ZOË PARK". `%` and `_` are matched literally. The compiled Postgres query uses `lower(...) LIKE lower(...)`, not `ILIKE`.
- `test_search_postgres.py` [SRCH-06]: the same cases on Postgres, when `ACCOUNTABLE_TEST_POSTGRES_URL` is set. Manual otherwise.
- `test_postgres.py` [NFR-06, SEED-01, REC-01, REC-04, REC-07, RULE-07, AUTH-08]: on Postgres, when `ACCOUNTABLE_TEST_POSTGRES_URL` is set: the migrations from empty and from the MVP, the sample data, and the main routes. Manual otherwise.
- `test_db.py`, `test_rules.py`, `test_api_*.py`, `test_dashboard.py`: as before, signed in, plus the new columns. `test_speed.py` [NFR-02]: every GET under 200 ms, signed in.

### Frontend unit tests (Vitest)

- `api/auth.test.ts` [AUTH-05, AUTH-06, AUTH-07, AUTH-12, AUTH-15, AUTH-16]: another tab's sign-out or sign-in is followed; a token naming someone else is never handed out. a 503 from `/api/auth/me` is tried again and never clears the session. Local mode signs in and keeps the token across a reload. Supabase mode calls supabase-js (mocked). Signing out clears the token and the query cache. `expired()` signs out.
- `api/client.test.ts` [AUTH-06, AUTH-08]: sends the bearer token. A 401 ends the session.
- `pages/SignIn/SignInPage.test.tsx` [AUTH-02, AUTH-03, AUTH-04, AUTH-13]: the fields, labels and button. No sign-up link. A wrong password shows the message, keeps the email and clears the password. The button reads "Signing in..." and is disabled while waiting. The "Local mode" tag shows only in local mode.
- `App.test.tsx` [AUTH-01, AUTH-06]: signed out, any URL shows sign-in and keeps the URL. After signing in, that page shows.
- `lib/theme.test.ts` [APP-03, APP-04, APP-05, decision 12, decision 14]: no stored choice means System. System follows a mocked `matchMedia` and its change event. A stored `"dark"` or `"light"` is kept. Blocked storage still works.
- `lib/initials.test.ts` [APP-08]: "Jo Smith" is JS, "Cher" is C, "Mary Ann van Dyke" is MD, "sam@example.com" is S, and extra spaces are ignored.
- `components/UserMenu.test.tsx` [APP-07, APP-09, AUTH-07]: the label carries the name. Opened, it shows the name, email, the three choices with the current one checked, and "Sign out". Picking Dark sets it. The keyboard opens, moves, picks and closes with focus back on the button. "Sign out" calls `signOut`.
- `components/AddedBy.test.tsx` [AUTH-10]: both parts, or only "Added by" when nobody has changed it since.
- `Timeline.test.tsx` [TL-02, AUTH-11], `DashboardPage.test.tsx` [DASH-12, AUTH-11], the three `*DetailPage.test.tsx` [AUTH-10]: the names show.
- `styles/tokens.test.ts` [COL-01]: unchanged. No new tokens.

### End-to-end tests (Playwright, local mode, against the built-in test users)

- `auth.spec.ts` [AUTH-01, AUTH-02, AUTH-03, AUTH-05, AUTH-06, AUTH-08, AUTH-13, success criterion 2]: signed out, each of the six screens shows sign-in, and signing in lands on the page asked for. A wrong password shows the message. A refresh stays signed in. Every API path from the OpenAPI list refuses without a token. Clearing the token mid-session returns to sign-in on the next request. The "Local mode" tag shows.
- `who.spec.ts` [AUTH-10, AUTH-11, RULE-16, success criterion 3]: Alex adds a deal and logs a note, and Sam edits the deal and moves it. The deal page shows "Added by Alex Morgan · Changed by Sam Patel", the timeline names each person, and recent activity names Sam on the stage change. A sample organization shows "Added by Sample data".
- `search.spec.ts` [SRCH-01, SRCH-02, SRCH-03, SRCH-04, SRCH-05, SRCH-06, success criterion 4]: as now, plus part of a name in upper, lower and mixed case finding an organization, a contact and a deal.
- `user-menu.spec.ts` [APP-01, APP-07, APP-08, APP-09, AUTH-07, LAY-01, LAY-08]: Alex's initials AM. The menu shows name and email. By keyboard only: open, pick Dark, close. "Sign out" shows sign-in. Sam signs in next and sees SP, and the dashboard shows no flash of Alex's data (the first API response after sign-in is for Sam's token).
- `theme.spec.ts` [APP-03, APP-04, APP-05, APP-06, decision 14, success criterion 5]: a new browser follows `colorScheme: "dark"`, then `"light"`, with no reload (`page.emulateMedia`). Choosing Light, then Dark, through the menu, survives a refresh and signing out. On System, no flash of the wrong mode at load.
- `a11y.spec.ts` [NFR-04, NFR-03, APP-06]: axe on the sign-in screen and with the user menu open, in both modes, plus the screens it covers now.
- Every existing spec runs signed in as Alex and passes unchanged [success criterion 2].

### Checked by hand

- NFR-01, NFR-09, success criterion 6: `npm run dev` and `npm start` with the real `.env`, signed in against Supabase. Then the live database through the Supabase MCP server: tables, `alembic_version` at `0002`, sample data loaded once, the signed-in person in `users`, no row left with an empty `created_by`.
- AUTH-08: on the live Supabase project, once `0004` has run, through the Supabase MCP server, read-only: `relrowsecurity` is on for every app table in `pg_class`, and `has_table_privilege('anon', ...)` and `has_table_privilege('authenticated', ...)` are false for each.
- AUTH-14, decision 16: in the Supabase dashboard, Authentication settings, "Allow new users to sign up" and "Allow anonymous sign-ins" are both off.
- NFR-06, NFR-07, NFR-08: the deployed app at its onrender.com address, signed in. The Render dashboard holds the three settings, and `render.yaml` holds no values.
- NFR-02: one screen and one save on the awake Render service, under a second.
- NFR-10, success criterion 1: `npm run check` with the real `.env` present and with it renamed. Both pass, and the Supabase logs (`query_logs` through MCP) show no requests during the runs.
- NFR-11: the slowest backend and frontend unit test durations, recorded in STATUS.
- LAY-07, LAY-08, design: ui-check on the sign-in screen and the menu in both modes.

## Departures during Build

What Build did differently from the tables above, and why. The spec's area files needed no change for any of them, except the two fixes after ui-check at the end of this list.

- **Built in order by one agent**, so `rules.py` took a required `user_id` from the start, with no temporary default for the sample user.
- **New small files:** `frontend/src/api/queryClient.ts` (the query client, so `auth.ts` can clear it), `frontend/src/components/LocalModeTag.module.css`, `e2e/users.ts` (the test users, ports and saved sign-ins, shared by the config, global setup and fixtures), `backend/tests/search_cases.py` (the search cases both `test_search.py` and `test_search_postgres.py` run), `backend/migrations/script.py.mako` (Alembic's template for new migrations).
- **Not changed:** `frontend/src/test/render.tsx`. Pages don't read the session; only the top bar does, and `App.test.tsx` signs in through the mocked backend instead.
- **`routers/dashboard.py`:** the monthly series grouped by `strftime`, which Postgres doesn't have. It now groups by `extract(year)` and `extract(month)`, which SQLAlchemy writes for both databases.
- **`db.py`:** `rebuild(engine)` drops every table and makes them again, stamped at the latest migration. `seed.reset` uses it, so `npm run seed` doesn't depend on the old file's version. `get_engine` passes the SQLite path, so a fresh checkout without `data/` gets the folder made.
- **Local mode's signing key** sits beside the database file (`data/local-auth.key` for `npm run dev`, a temporary folder for the tests), so each test run has its own.
- **`seed.main`** (`npm run seed`) always resets the local SQLite file, even when `.env` names Supabase, rather than refusing; `seed.reset` still refuses Postgres.
- **Test clients don't run the app's startup**, which now seeds any database without organizations. `conftest.py`'s clients aren't entered with `with`; `test_seed.py` runs the startup on purpose.
- **`AddedBy`** shows "Changed by" when the time differs or the person does: times are kept to the second, so someone else's change in the same second still shows.
- **The user menu** draws the initials with CSS (`content: attr(data-initials)`), like an avatar picture, so the button's name is exactly APP-07's label and axe's label-in-name rule passes. It's non-modal and not portalled, so it stays inside the top bar's landmark and doesn't hide the page from screen readers; keyboard behavior (APP-09) is unchanged.
- **`npm start`** runs on port 8000. An npm script can't read `PORT` with a default on Mac, Linux and Windows alike; `render.yaml` passes Render's `$PORT` itself. `render.yaml` also sets `NODE_VERSION` for the build.
- **`.gitleaks.toml`** allows two git-ignored folders: `playwright/.auth/` (the e2e sign-ins, local-mode tokens signed with a throwaway key) and `frontend/dist/` (minified supabase-js trips the generic key rule). `playwright/.auth/` is added to `.gitignore`.
- **`e2e/pipeline.spec.ts`:** one test read the board straight after loading the page; it now waits for its card, since signing in adds a request before the board draws.
- **`test_search_postgres.py`** wasn't run: Docker wasn't running on this computer and no other Postgres was to hand.
- **After ui-check, overdue follow-ups on timelines:** the timeline showed an overdue follow-up in the upcoming style, because activities carried no overdue flag and only the dashboard worked it out. `queries.activity_select` now adds `follow_up_overdue` (RULE-08, against the server's today, like `is_late` on deals), `ActivityOut` returns it and `Timeline.tsx` shows "Follow up <date>, overdue" in `alert-text`. TL-02 in `docs/specs/activities.md` says so.
- **After ui-check, the top bar at narrow widths:** it ran past the right edge between about 1100px and 1250px wide (FEEL-01). The search box now narrows from 280px to 160px, the wordmark, tabs and New deal button don't shrink, the tab icons go below 1260px (was 1180px) and the New deal label below 1100px. Files: `TopBar.tsx`, `TopBar.module.css`, `GlobalSearch.module.css`. LAY-01 in `docs/specs/design.md` says so.
- **After ui-check, screenshot folder:** Playwright MCP 0.0.87 saves a file with an explicit name relative to the project root; `--output-dir` only covers automatically named files. So ui-check's screenshots landed in the root. `.claude/hooks/ui-check-files.mjs` now only allows `.playwright-mcp/<name>`, `.claude/agents/ui-check.md` and `AGENTS.md` say so, and `.mcp.json` passes `--output-dir .playwright-mcp` for the automatic files.
- **After the branch review, sign-up and anonymous sessions:** any token Supabase signed was accepted, and Supabase lets anyone sign up with the public key by default. `check_token` now refuses `is_anonymous` tokens (new AUTH-14), and decision 16 says the project's sign-up and anonymous sign-in settings must be off, checked by hand.
- **After the branch review, unreachable signing keys:** a failed fetch of Supabase's keys was a 401, which signed everyone out. It's now a 503 (`SignInUnavailable`); `auth.ts` treats only a 401 from `/api/auth/me` as signed out, tries twice more, then shows sign-in with a message but keeps the session (new AUTH-15). `lifespan` fetches the keys at startup (`warm_signing_keys`), with a 10-second timeout.
- **After the branch review, Supabase's transaction pooler:** psycopg prepares a statement after five runs, which breaks on a transaction pooler. Reproduced against PgBouncer in transaction mode (10 errors in 200 queries, none with the fix). `make_engine` now passes `prepare_threshold=None` for Postgres.
- **After the branch review, Postgres tests:** new `backend/tests/test_postgres.py` (migrations from empty and from the MVP, the sample data and the main routes), opt-in with `ACCOUNTABLE_TEST_POSTGRES_URL` like `test_search_postgres.py`, and refusing a URL that names Supabase. Both ran by hand on Postgres 17 in Docker, directly and through the pooler: 7 passed. SRCH-06 is marked manual in the trace matrix, since neither runs in `npm run check`.
- **At Deploy, harness (`docs/IMPROVE.md`):** `backend/tests/test_trace_matrix.py` (a trace-matrix row naming a test that `npm run check` skips must say manual), a top-bar test in `e2e/smoke.spec.ts` [FEEL-01, LAY-01], `npm run test:postgres` (`scripts/test-postgres.mjs`), and `@playwright/mcp` pinned to 0.0.87 in `.mcp.json`.
- **After the independent review (`docs/INDEPENDENT_REVIEW.md`):**
  - Migration `0004`: row-level security on every table and no grants for Supabase's `anon` and `authenticated` roles, now or later, so the Data API reaches nothing (AUTH-08). Postgres only.
  - Migration `0003`: `users.name` and `users.email` are `Text`, since Supabase limits neither (REC-07).
  - `queries.expected_revenue` widens value to BigInteger before multiplying; a deal's value is capped at 1,000,000,000 in `schemas.py` and the deal form (REC-04).
  - `auth._signing_key`: fetching and reading Supabase's keys is kept apart from checking the token, so a malformed or empty key response is a 503 and startup carries on; an unknown key id refetches at most every 30 seconds (AUTH-15).
  - `auth.ts`: tabs follow each other's sign-out and sign-in, and `getToken` throws `SessionChanged` for a token naming someone else, which `client.ts` turns into a 401 without sending (new AUTH-16). Frontend test tokens are JWT-shaped (`fakeToken`), since the app now reads who a token names.
  - The e2e console check allows only a named request with a named status (`expectedFailures`), not any line matching a pattern; NFR-05 says which. `e2e/console-check.spec.ts` tests the matcher. The ended-session e2e test now uses a refused token that still names Alex, as a real expired one does.
  - Two comments listed ID ranges; now each ID.
