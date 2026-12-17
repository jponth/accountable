# Tech stack

The technical design for the MVP. `docs/spec.md` and its area files in `docs/specs/` say what the app does; this says how it's built.

## Stack

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

## Architecture

Three pieces: a React app in the browser, a FastAPI server, and a database. The shared app runs as one web service on Render's free plan, with its data in Postgres on Supabase and sign-in through Supabase Auth. On this computer it runs against Supabase when `.env` holds the settings, or in local mode (a SQLite file and two built-in test users) when it doesn't. The tests always use local mode.

```
Browser                         Backend (FastAPI, port 8000)            Disk
+---------------------+         +--------------------------------+      +-------------------+
| pages/              |         | routers/   HTTP in and out,    |      | data/             |
|   screens           |         |            Pydantic checks     |      |   accountable.db  |
| components/         |  JSON   |    |                           |      |   (SQLite)        |
|   shared UI         | ------> | rules/     business rules,     |      |                   |
| api/                |  /api   |            one transaction     | ---> |                   |
|   TanStack Query    | <------ |    |       per change          |      |                   |
|   hooks + fetch     |         | db.py      tables, engine      |      |                   |
+---------------------+         +--------------------------------+      +-------------------+
  Vite dev server (5173)
  proxies /api to 8000
```

- **One way in to the data.** The browser only talks to the API, and only the backend touches the database. There is no data kept in the browser between visits.
- **Backend layers.** Each layer calls only the one below it:
  - `routers/` turn HTTP requests into calls and results into JSON. They hold no business logic.
  - `rules/` holds every rule from the spec (stage probabilities, the cascade, stage changes, won to customer, card order, delivery updates) and runs each change in one transaction. One file per record type; `rules/__init__.py` re-exports every name, so callers write `rules.<name>`.
  - `db.py` defines the tables with SQLAlchemy Core. Reads for lists and the dashboard can go straight from a router to SQLAlchemy queries, since they change nothing.
  - `queries.py` holds the definitions that reads share, written once as SQLAlchemy expressions: open deal, late deal, expected revenue, open follow-up, which activities show, and a delivery's latest update and status (RULE-18, RULE-19). Routers import these and never write their own version, so every screen agrees on what "open" or "late" means.
- **Frontend layers.** Each layer calls only the one below it:
  - `pages/` are the screens and own the URL.
  - `components/` are shared pieces that get their data through props.
  - `api/` is the only code that calls `fetch`. Each record type has its query and mutation hooks there. The TypeScript types are generated from the backend's OpenAPI schema, and every query key is defined in `api/keys.ts`.
- **Where state lives.**
  - The database is the only source of truth.
  - TanStack Query keeps a cache of what the server returned. After a change, the hook invalidates the lists that change affects (for example, a deal move refreshes deals, which the pipeline board reads too, and the dashboard), so screens never go stale.
  - Plain React state holds only what's on screen: form inputs, open dialogs, table sort and search.
- **A change, end to end.** Dragging a card to Won: the board moves the card at once, the hook calls `POST /api/deals/{id}/move`, the router checks the body, `rules/deals.py` sets stage, position, probability and close date, makes the main contact a customer and logs a stage-change activity, all in one transaction, and the hook refreshes the affected lists. If the call fails, the card goes back and an error shows.
- **Startup.** The backend reads its settings (`settings.py`), runs the Alembic migrations, and seeds the sample data if there are no organizations. `npm run dev` starts both servers; the tests start their own copies on other ports with their own database.
- **Signing in.** The browser asks `GET /api/auth/config` which mode the backend is in. In Supabase mode it signs in with supabase-js, which keeps and renews the session; in local mode it posts to `/api/auth/local/sign-in` and keeps the token in localStorage. `api/client.ts` sends the token as `Authorization: Bearer` on every request. `auth.current_user` checks it on every record route (Supabase's tokens against the project's public signing keys, fetched once and cached; local ones against a key the backend made), records the person in `users`, and passes the user to the rules, which stamp `created_by` and `updated_by`. A 401 sends the browser back to sign-in. An anonymous Supabase session's token is refused (AUTH-14). If Supabase's keys can't be fetched, the answer is 503, not 401, so the browser keeps its session and tries again (AUTH-15); `lifespan` fetches the keys at startup. `auth._signing_key` keeps fetching and reading the keys (a 503 when it fails) apart from checking the token (a 401). Every tab shares the token in storage: `auth.ts` follows another tab's sign-out or sign-in (a `storage` event, or supabase-js's auth events), and `getToken` refuses to hand out a token naming someone other than this tab's person (AUTH-16).
- **Settings.** `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, from the environment or `.env` at the repo root: all three or none. `ACCOUNTABLE_LOCAL=1` forces local mode and ignores them; pytest, Playwright and CI set it. On Render (where `RENDER` is set) local mode is refused.
- **Unmerged branches.** `npm run dev` with `.env` migrates the shared Supabase database at startup. Run a branch that changes the schema in local mode (`ACCOUNTABLE_LOCAL=1 npm run dev`) until it's merged.

## Layout

```
package.json            npm scripts and workspaces (frontend)
pyproject.toml, uv.lock backend dependencies
backend/
  app/
    main.py             FastAPI app, mounts the routers under /api, serves frontend/dist when built
    settings.py         local or Supabase mode, and the three settings
    auth.py             current_user: checks the token, keeps the users table; local mode's test users
    db.py               engine, table definitions (SQLAlchemy Core), run_migrations
    schemas/            Pydantic models for requests and responses, one file per record type
    rules/              business rules, one file per record type: stage probabilities, cascade,
                        stage changes, won to customer, project managers and delivery updates
    queries.py          shared read definitions: open, late, expected revenue, follow-ups, visible
                        activities, delivery rows and status
    routers/            auth, organizations, contacts, deals, deliveries, activities, dashboard, search
    seed.py             sample data, run on an empty database and by npm run seed
  migrations/           Alembic: 0001 the MVP schema, 0002 users and who added each record,
                        0003 names of any length, 0004 no Data API access on Postgres,
                        0005 deliveries
  alembic.ini           for running Alembic by hand
  tests/                pytest
frontend/
  src/
    api/                fetch client, generated types, query keys, TanStack Query hooks (one file per record type)
    pages/              one folder per screen: Dashboard, Organizations, Contacts, Deals, Deliveries, Pipeline
    components/         shared pieces: DataTable, RecordDialog, ConfirmDialog, Timeline, StageBadge,
                        the delivery dialogs and the stage picker
    lib/                formatting (money, dates, percentages), the stage list and delivery statuses
    styles/             brand tokens and global styles
e2e/                    Playwright Test
data/                   the local SQLite file and local mode's signing key (git-ignored)
render.yaml             the Render web service
```

## Backend

- **Dependencies:** `fastapi`, `uvicorn`, `sqlalchemy` (2.x, Core only), `pydantic`, `alembic` (migrations), `psycopg[binary]` (Postgres driver), `pyjwt[crypto]` (checking and, in local mode, signing tokens). Dev: `pytest`, `pytest-cov`, `httpx` (for FastAPI's TestClient), `ruff`, `ty`.
- **Database:** Supabase's Postgres from `DATABASE_URL`, or the SQLite file `data/accountable.db` (or the path in `ACCOUNTABLE_DB_PATH`). On SQLite, foreign keys are switched on for every connection, and `lower()` is replaced with Python's, which folds every letter as Postgres's does (search, decision 19). On Postgres, psycopg never prepares statements (`prepare_threshold=None`), because Supabase's transaction pooler, the usual way in from Render, which has no IPv6, hands each transaction to any server connection. Migration `0004` turns on row-level security, with no policies, on every table and takes the grants away from Supabase's `anon` and `authenticated` roles, so the Data API reaches nothing (`0005` does the same for the delivery tables, since row-level security is per table); the backend connects as the owner, which row-level security doesn't apply to.
- **Schema:** Alembic migrations in `backend/migrations/`, run at every startup. A SQLite file made before migrations is marked as at `0001` and brought up from there. A schema change is a new migration, and `test_migrations.py` checks the migrations build exactly what `db.py` describes. The unit tests use `metadata.create_all`.
- **Tables:** see Database below.
- **Card order:** `position` is a float. A dropped card takes the midpoint of its new neighbors. If the gap gets too small (under 1e-6), the column is renumbered 1, 2, 3 and so on. A new card goes above the current top card.
- **Business rules:** live in `rules/`. Routers call them and never change linked records themselves. A move, a cascade or a stage change runs in one transaction, so it either happens completely or not at all.
- **One file per record type:** `rules/` and `schemas/` are packages, split when deliveries arrived: `organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `deliveries.py`, with what they share in `_shared.py` (and `users.py`, `dashboard.py`, `search.py` in `schemas/`). Each `__init__.py` re-exports every name.
- **Validation:** Pydantic models check required fields, ranges (value at least 0, probability 0 to 100) and that an activity has a contact or a deal. A bad request gets a 422 with the field name, which the frontend shows beside that field.
- **Today:** the server's local date. Late deals, overdue follow-ups, the dashboard's months and the sample data's dates all use it.
- **Dashboard:** `GET /api/dashboard` works out every figure with SQL aggregates, in one response, so the page makes one request.

## Database

The record tables, defined with SQLAlchemy Core in `backend/app/db.py`, with `users`. The fields and their meaning come from the spec's record tables (REC-01, REC-02, REC-03, REC-04, REC-06, REC-08, REC-09, REC-10 in `docs/specs/`); this is how they're stored.

```
organizations 1 ---- * contacts        contacts.organization_id (optional)
organizations 1 ---- * deals           deals.organization_id (required)
contacts      1 ---- * deals           deals.contact_id, the main contact (optional)
contacts      1 ---- * activities      activities.contact_id (optional)
deals         1 ---- * activities      activities.deal_id (optional, but one of the two is required)
organizations 1 ---- * contacts, deals deactivated_with_org_id (set only by the cascade)
deals         1 ---- 0..1 deliveries   deliveries.deal_id (unique)
deliveries    1 ---- * delivery_updates
delivery_stages 1 -- * delivery_updates
```

### Conventions

- **Table names** are plural and snake_case. Every table has these columns:

  | Column | Type | Null | Notes |
  |---|---|---|---|
  | `id` | Integer | no | primary key, autoincrement |
  | `is_active` | Boolean | no | default true, indexed |
  | `created_at` | DateTime | no | set by the app on insert |
  | `updated_at` | DateTime | no | set by the app on insert and every update |

- **Types:**
  - Money is whole US dollars as an `Integer`.
  - Probability is a whole percent as an `Integer`.
  - Dates are `Date` and timestamps are `DateTime`. SQLite stores both as ISO text.
  - Timestamps are the server's local time with no time zone, which matches "today" being the server's local date. Time zones arrive with Supabase.
  - Short text has a length limit (`String(n)`), so the same definitions work on Postgres later. Long text is `Text`.
  - Fixed lists (stage, status, activity type) are `String` columns with a `CHECK` constraint, not separate lookup tables.
- **Foreign keys** are switched on for every connection and use `ON DELETE RESTRICT`. Nothing is deleted, so this only guards against mistakes. The database never cascades anything; making records inactive is done by `rules/`.
- **Blank optional text** is saved as `NULL`, not an empty string.

### organizations

| Column | Type | Null | Notes |
|---|---|---|---|
| `name` | String(200) | no | indexed, for search |
| `website` | String(500) | yes | |
| `industry` | String(100) | yes | |
| `notes` | Text | yes | |

### contacts

| Column | Type | Null | Notes |
|---|---|---|---|
| `name` | String(200) | no | indexed, for search |
| `email` | String(254) | yes | format checked by Pydantic; searched |
| `phone` | String(50) | yes | |
| `job_title` | String(100) | yes | |
| `organization_id` | Integer | yes | FK to `organizations.id`, indexed |
| `status` | String(20) | no | default `lead`; CHECK in (`lead`, `qualified`, `customer`); indexed |
| `deactivated_with_org_id` | Integer | yes | FK to `organizations.id`, indexed |

### deals

| Column | Type | Null | Notes |
|---|---|---|---|
| `name` | String(200) | no | indexed, for search |
| `organization_id` | Integer | no | FK to `organizations.id`, indexed |
| `contact_id` | Integer | yes | FK to `contacts.id`, indexed. The main contact; the database doesn't require them to belong to the deal's organization |
| `stage` | String(20) | no | default `new`; CHECK in (`new`, `qualified`, `proposal`, `negotiation`, `won`, `lost`) |
| `value` | Integer | no | CHECK `value >= 0`; the API allows up to 1,000,000,000 (REC-04), and queries widen it to BigInteger before multiplying |
| `probability` | Integer | no | CHECK between 0 and 100 |
| `close_date` | Date | yes | indexed, for late deals |
| `position` | Float | no | order within its stage column |
| `deactivated_with_org_id` | Integer | yes | FK to `organizations.id`, indexed |

Index on (`stage`, `position`) for drawing the pipeline columns in order.

Stages are stored in lower case and shown with a capital letter by the frontend (`lib/` holds the stage list with labels, colors and probabilities).

### activities

| Column | Type | Null | Notes |
|---|---|---|---|
| `type` | String(20) | no | CHECK in (`note`, `call`, `email`, `stage_change`) |
| `contact_id` | Integer | yes | FK to `contacts.id`, indexed |
| `deal_id` | Integer | yes | FK to `deals.id`, indexed |
| `description` | Text | no | |
| `occurred_at` | DateTime | no | default now; indexed, for timelines and recent activity |
| `follow_up_date` | Date | yes | indexed, for the follow-up lists |
| `follow_up_done` | Boolean | no | default false |

CHECK that `contact_id` or `deal_id` is set. A stage-change activity sets both: the deal and its main contact, if it has one.

### deliveries

No `is_active`: a delivery is active when its deal is (decision 23). A row is added when the first project manager is assigned (decision 21), so a Won deal without one has none.

| Column | Type | Null | Notes |
|---|---|---|---|
| `id`, `created_at`, `updated_at`, `created_by`, `updated_by` | | no | as every table, without `is_active` |
| `deal_id` | Integer | no | FK to `deals.id`, unique |
| `project_manager` | Text | no | a name, not a user |

### delivery_updates

| Column | Type | Null | Notes |
|---|---|---|---|
| `delivery_id` | Integer | no | FK to `deliveries.id`, indexed |
| `delivery_stage_id` | Integer | no | FK to `delivery_stages.id` |
| `percent_complete` | Integer | no | CHECK between 0 and 100 |
| `reported_on` | Date | no | not after today, checked by `rules/deliveries.py` |

### delivery_stages

| Column | Type | Null | Notes |
|---|---|---|---|
| `id`, `created_at`, `created_by` | | no | no `updated_*` or `is_active`: names aren't renamed or removed yet |
| `name` | Text | no | as first typed |
| `name_key` | Text | no | unique; the name trimmed and folded with Python's `lower()`, as search folds (decision 19), so names match ignoring case on both databases |

The five starting names are added by "Sample data", by migration `0005` and by `db.ensure_delivery_stages` for tables made from the definitions.

### What the database doesn't hold

- **Expected revenue, late, open and overdue** are worked out in queries from the columns above, never stored, so they can't go out of date. So is a delivery's status (decision 22).
- **Stage history** is the `stage_change` activities, not a separate table.
- **Passwords.** Supabase Auth holds them. The `users` table keeps only id, name, email (both `Text`, any length) and when the person was last seen.

## API

JSON over HTTP from FastAPI, under `/api`. Request and response bodies are the Pydantic models in `schemas/`.

- List endpoints return active records only, unless `include_inactive=true` is passed.
- Records are never deleted, so there are no `DELETE` endpoints.
- Errors use FastAPI's usual shape: 404 for an unknown id, and 422 with field names for bad input.

| Method and path | What it does |
|---|---|
| `GET /api/organizations` | List organizations, with contact count, open deal count and open pipeline value |
| `POST /api/organizations` | Add an organization |
| `GET /api/organizations/{id}` | One organization, with its contacts and deals |
| `PATCH /api/organizations/{id}` | Edit an organization |
| `GET /api/organizations/{id}/deactivate-preview` | How many contacts and open deals would go inactive with it |
| `POST /api/organizations/{id}/deactivate` | Make it inactive, cascading to its contacts and open deals |
| `POST /api/organizations/{id}/reactivate` | Make it active again, with the records that went inactive with it |
| `GET /api/contacts` | List contacts; `?status=lead\|qualified\|customer` filters |
| `POST /api/contacts`, `GET/PATCH /api/contacts/{id}` | Add, get (with organization, deals and timeline), edit |
| `POST /api/contacts/{id}/deactivate`, `/reactivate` | Make inactive or active |
| `GET /api/deals` | List deals, with expected revenue and a late flag |
| `POST /api/deals`, `GET/PATCH /api/deals/{id}` | Add (at the top of its stage's column), get (with links, timeline and whether it has a delivery), edit. A stage change through `PATCH` applies the same rules as a move. |
| `POST /api/deals/{id}/move` | Body `{stage, before_id, after_id}`. Changes stage and position in one transaction and applies the stage rules |
| `POST /api/deals/{id}/deactivate`, `/reactivate` | Make inactive or active |
| `GET /api/activities` | List activities, newest first; `?contact_id=` or `?deal_id=` for a timeline |
| `POST /api/activities`, `PATCH /api/activities/{id}` | Log or edit a note, call or email. Stage-change entries can't be edited. |
| `POST /api/activities/{id}/deactivate`, `/reactivate` | Make inactive or active |
| `GET /api/deliveries` | One row per deal from RULE-17, with status and the latest update; `?include_inactive=true` adds inactive deals'. `id` is the deal's |
| `GET /api/deliveries/{deal_id}` | One deal's delivery with its links, who added and changed it, and every update, latest first. 404 for a deal outside RULE-17 |
| `PUT /api/deliveries/{deal_id}/project-manager` | Body `{project_manager}`. Assigns the first, which starts the delivery, or changes it. 409 for an inactive deal, or one that isn't Won and has no delivery |
| `POST /api/deliveries/{deal_id}/updates` | Body `{stage, percent_complete, reported_on}`. The stage is a name, matched ignoring case or added. 422 with the field for RULE-20, RULE-21, RULE-22 |
| `PATCH /api/delivery-updates/{id}` | Edit an update, same checks |
| `POST /api/delivery-updates/{id}/deactivate`, `/reactivate` | Make inactive or active; reactivating out of order is a 422 (RULE-24) |
| `GET /api/delivery-stages` | The stage names: the five starting ones in order, then the rest A to Z |
| `GET /api/dashboard` | Every dashboard figure in one response: tiles, monthly series, funnel, follow-ups and recent activity |
| `GET /api/followups` | Open follow-ups, split into overdue and upcoming |
| `GET /api/search?q=` | Active organizations, contacts and deals matching `q` (2+ characters), up to 5 of each type |
| `GET /api/auth/config` | Which mode, and in Supabase mode the project URL and publishable key. No token needed |
| `POST /api/auth/local/sign-in` | Local mode only (404 otherwise): `{email, password}` gives `{token, user}`. No token needed |
| `GET /api/auth/me` | The signed-in user |

Every route needs a bearer token except `/api/health`, `/api/auth/config` and `/api/auth/local/sign-in` (AUTH-08). Record reads include `created_by_name` and `updated_by_name`.

## Frontend

- **Libraries:**
  - React Router: screens and URLs
  - TanStack Query: fetching data, and refreshing the affected lists after every change
  - TanStack Table: sorting and searching tables. Tables are searched and sorted in the browser; the largest list is about 150 rows.
  - Recharts: the line and bar charts
  - dnd-kit (core and sortable): the pipeline board, with its keyboard sensor
  - Radix UI primitives: dialogs, dropdown menus, toggles, checkboxes, tooltips
  - Sonner: short save confirmations
  - lucide-react: icons
  - `@fontsource` packages for Instrument Sans, Instrument Serif and JetBrains Mono, so the fonts are bundled
  - `@supabase/supabase-js`: signing in against Supabase, keeping and renewing the session
  - `downshift`: the delivery stage combobox (pick from the list or type a new name), following the ARIA combobox pattern
- **Styling:** plain CSS, no CSS framework.
  - `styles/tokens.css` holds the brand's colors, fonts, radii and shadow as CSS variables, named as in the spec (`--page`, `--panel`, `--ink`, `--primary-text` and so on), so no color is written anywhere else.
  - Each component has its own CSS Module (`Component.module.css`), which Vite supports with no extra packages.
- **Talking to the backend:** in development Vite proxies `/api` to the backend; built, FastAPI serves the page and the API from one address. Either way there's no CORS setup.
- **Session:** `api/auth.ts` holds who is signed in (`useSession()`), `signIn`, `signOut` and `getToken`. Signing out clears the TanStack Query cache before the sign-in screen draws. The app shell is keyed by user, so nothing on screen survives into the next session.
- **Types from the backend:** `openapi-typescript` generates `api/schema.d.ts` from FastAPI's OpenAPI schema (`npm run gen:types`), and `api/types.ts` gives the generated types short names (`Deal`, `Contact` and so on). Nothing is copied from `schemas/` by hand, so a backend field change shows up as a type error instead of a runtime bug.
- **Query keys:** every TanStack Query key is defined in `api/keys.ts`, so a mutation in one file can invalidate another file's queries without repeating string literals.
- **Pipeline moves:** the board updates at once (an optimistic update in TanStack Query), calls `POST /api/deals/{id}/move`, and on failure puts the card back and shows an error.
- **Forms:** plain React state, one shared `RecordDialog` with a field component for each input type. Required fields are checked in the browser before saving, and the backend's 422 field errors are shown beside their fields.
- **Formatting:** one place in `lib/` formats money (`$12,500`, `$85K`), percentages and dates, using `Intl` with `en-US`.

## Commands

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend (`uv run uvicorn` on port 8000, with reload) and the frontend (Vite on port 5173) together, using `concurrently`. The backend reads `.env` itself
- `npm run build` builds the frontend into `frontend/dist`; `npm start` builds it and runs the backend on port 8000 serving both, as Render does
- Render: `render.yaml` describes one free web service; the three settings are entered in Render's dashboard
- `npm test` runs all the tests and fails if any test fails or unit test coverage (backend or frontend) is under 80%
- `npm run check` runs every check: Prettier and ESLint (TypeScript, React Hooks and jsx-a11y recommended rules) on the frontend, `ruff format` and `ruff check` on the backend, a complexity limit of 15 per function, `tsc` and `ty`, gitleaks over the history and working tree, then `npm test`. `npm run check:quick` skips the end-to-end tests
- `npm run format` fixes formatting with Prettier and `ruff format`
- A lefthook pre-commit hook formats the staged files, then runs lint, type checks and gitleaks. `npm install` sets it up
- CI (`.github/workflows/ci.yml`) runs gitleaks, then `npm run check:quick`, on every push to any branch. The end-to-end tests run only on the developer's computer, in `npm run check`
- `npm run seed` resets the local SQLite file to the sample data, keeping the people who signed in. It never touches Supabase
- `npm run gen:types` regenerates the frontend's API types from the backend; `npm test` runs it first, so stale types fail the tests

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

## Testing

1. Unit tests for the frontend, using Vitest and Testing Library: formatting, table search and sort, forms and the pipeline's totals.
2. Unit tests for the backend, using pytest and FastAPI's TestClient: every business rule, every endpoint's validation, and the dashboard's figures against known data.
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome (`channel: 'chrome'`). They start the app themselves on ports 8001 and 5174, so `npm test` needs nothing else running and doesn't clash with `npm run dev`.

The tests use a database of their own: each pytest run uses a temporary file, and the end-to-end run uses a fresh seeded file in a temporary folder set through `ACCOUNTABLE_DB_PATH`. Running them never changes your data. They run in local mode (`ACCOUNTABLE_LOCAL=1`), so they never read `.env` or reach Supabase. Playwright's `e2e/global-setup.ts` signs in Alex and Sam once and saves each to `playwright/.auth/`; every test starts signed in as Alex. `test_search_postgres.py` (the search cases) and `test_postgres.py` (the migrations, the sample data and the main routes) run on a real Postgres when `ACCOUNTABLE_TEST_POSTGRES_URL` points at a throwaway one, and are skipped otherwise. `npm run test:postgres` (`scripts/test-postgres.mjs`) starts one in Docker, runs them and removes it.

The sample data is deterministic: a fixed random seed and dates relative to today, so tests can rely on its shape (every stage present, some late deals, some overdue follow-ups).
