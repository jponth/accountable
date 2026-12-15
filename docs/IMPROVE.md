# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. To spot repeats, compare with the earlier reviews in `docs/STATUS.md`, so record this review's findings there too.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date.
4. Note in `docs/STATUS.md` what changed in the harness and which repeated mistake each change answers.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
