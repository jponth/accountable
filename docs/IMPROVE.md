# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what ui-check found, what the person corrected and what the checks caught. Record this review's findings in `docs/STATUS.md`, each with its kind (for example "a claim without real proof", "works locally, breaks where it's deployed", "docs fell behind Build"). Use a kind from an earlier review when one fits, so repeats show up by kind and not only by exact wording.
2. For a kind of mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md (and the reviewer agent's list of passes, if you add a pass), or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Before relying on a new check, make it fail on the old mistake once, then put the code back.
3. Remove anything out of date, including items in STATUS.md's lists of things to do that are now done.
4. Note in `docs/STATUS.md` what changed in the harness and which repeated mistake each change answers.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
