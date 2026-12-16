# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what the current change's `plan.md` and the spec say (`docs/spec.md` and every area file in `docs/specs/` the change touches), with nothing missing and nothing extra. Every area file the change affects is up to date in the same change, and `docs/spec.md` too when the summary or the index changes: each area file is listed in the index, and each ID and decision sits in the file the index names for it.
- **Described by the spec:** flag any code that neither `docs/spec.md` nor its area files in `docs/specs/` describe, whether it came from this change or was already there.
- **Coding standards:** the code follows `docs/STANDARDS.md`.
- **Proof:** every claim in the requirements the change touches, including each row of a table such as COL-01, is proved by a test or marked manual in `docs/trace_matrix.md`. A test that lists known failures as expected is a finding, not proof, and so is a test `npm run check` skips (such as the opt-in Postgres tests): what only it proves is marked manual, with when it last ran.
- **Runs where it's deployed:** the change works on Supabase's Postgres behind its transaction pooler, with Supabase Auth's real settings, on Render's free plan (no IPv6, sleeps when idle, starts cold), not only on SQLite in local mode. Look for SQL or column limits that only one database enforces, connection settings, defaults of an outside service the code relies on, and a slow or failed call to an outside service being handled as something else.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
