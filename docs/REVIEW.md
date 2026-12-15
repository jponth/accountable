# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and plan.md:** the change does what `docs/spec.md` and the current change's `plan.md` say, with nothing missing and nothing extra.
- **Described by spec.md:** flag any code that `docs/spec.md` doesn't describe, whether it came from this change or was already there.
- **Coding standards:** the code follows `docs/STANDARDS.md`.
- **Proof:** every claim in the requirements the change touches, including each row of a table such as COL-01, is proved by a test or marked manual in `docs/trace_matrix.md`. A test that lists known failures as expected is a finding, not proof.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
