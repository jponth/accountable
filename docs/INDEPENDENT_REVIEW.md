# Independent review of multi-user

Compared `dc3cfeb` with the merge base on main, `75ff324`, under `docs/REVIEW.md`. Style excluded. Hold the merge for the Important findings below.

## Important

### 1. Supabase table access depends on project defaults

`backend/migrations/versions/0001_mvp.py:35` and `0002_users.py:23` create the CRM and users tables in the default schema without enabling row-level security or restricting grants. On projects where Supabase automatically exposes new public tables, the Data API can allow anonymous access to records and staff emails independently of FastAPI's token checks. Disabling sign-ups does nothing to restrict these grants. [Supabase documents how the defaults vary by project](https://supabase.com/docs/guides/api/securing-your-api). I did not verify the live project's settings.

Add a forward migration protecting existing installations as well as fresh ones, including Alembic's version table. Verify that neither browser role can access tables directly and that the backend still works. Record that check alongside AUTH-08.

### 2. Signing out leaves another local tab open under the old identity

`frontend/src/api/auth.ts:114-119,133-138,205-210` reads the shared local token for every request but clears React state and cached records only in the current tab. Open two local tabs as Alex, sign out in one and sign in there as Sam. The other tab still shows Alex's menu, records and unsaved edits. Saving there now sends Sam's token and credits Sam for the edit (AUTH-06, AUTH-07, RULE-16).

Invalidate the old session and clear its UI when storage changes. Check the token still belongs to the active session before sending a write. Cover this sequence with two pages in one browser context.

### 3. Valid deals can overflow PostgreSQL during a save

`backend/migrations/versions/0001_mvp.py:73` stores value and probability as integers. In `backend/app/queries.py:34` the database multiplies them before division. A $30,000,000 deal at 75% produces an intermediate 2,250,000,000, above the signed 32-bit limit. The deal readback runs inside the write transaction, so a valid save rolls back. SQLite misses this failure. Values above 2,147,483,647 also fail on insertion despite passing `backend/app/schemas.py:72` (REC-04, RULE-07).

Widen the operands before multiplication, align storage and validation with the supported dollar range, and test large saves and dashboard totals on PostgreSQL.

### 4. A user's name can prevent every authenticated request on PostgreSQL

`backend/app/auth.py:148,175-186` persists the full display name or fallback email. `backend/migrations/versions/0002_users.py:26-27` limits names to 200 characters but allows 254 for email. A 201-character display name or fallback email causes a PostgreSQL length error on sign-in and subsequent requests. SQLite ignores the declared width. Use a text column for the resolved name and test both cases on PostgreSQL (REC-07, decision 17).

### 5. Invalid signing-key responses can stop startup or end valid sessions

`backend/app/auth.py:117-126,152-158` handles connection failures, but PyJWT parses the response with `json.load`. A successful HTTP response containing malformed JSON raises a decoding error. It escapes the startup handler and falls under `ValueError` during request verification, turning a provider failure into a 401. The browser then discards the session (AUTH-15).

Handle key retrieval and parsing separately from token validation. Test malformed provider responses at startup and after cache expiry. Startup should continue, requests should return 503, and genuinely invalid tokens should still return 401.

### 6. The console check suppresses failures in both refusal flows

`e2e/auth.spec.ts:5,37,84` allows any console error matching `status of 401` throughout the wrong-password and expired-session tests. An unrelated failed request can pass too. `docs/trace_matrix.md:198` claims every end-to-end test proves NFR-05. The review policy explicitly excludes expected failures as proof. Remove the blanket exemptions and resolve the discrepancy between the required 401 responses and the console requirement. Verify unrelated console errors still fail both tests.

### 7. Two new references violate the searchable ID rule

`frontend/src/api/auth.ts:2` and `frontend/src/pages/SignIn/SignInPage.tsx:6` compress requirement IDs into ranges. This makes intermediate IDs invisible to plain searches. Expand both lists individually as required by AGENTS.md. The review policy classifies this repository rule violation as Important.

## Verification

`npm run check` passed in an isolated copy of the branch. The run passed 208 backend tests, 190 frontend tests and 74 browser tests. It skipped seven opt-in PostgreSQL tests. I reproduced the startup failure in finding 5 with a mocked malformed response and observed `JSONDecodeError`. The other findings come from source review. I did not run against live Supabase or Render.
