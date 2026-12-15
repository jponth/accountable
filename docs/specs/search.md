# Spec: Global search

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

19\. **Search behaves the same on both databases.** The tests run on SQLite and the shared app on Postgres, which compare text differently: SQLite's `LIKE` ignores case for plain letters only, and Postgres's `LIKE` doesn't ignore case at all. Search does its own case folding so a search gives the same results on either, accented letters included.

## Requirements

**Global search** (top bar, on every screen):
- **SRCH-01** Pressing `/` anywhere outside a text field puts the cursor in the box.
- **SRCH-02** Typing two or more characters shows a dropdown of matching organizations, contacts and deals, grouped by type, with up to 5 of each. Matches are on name, plus email for contacts and organization name for deals.
- **SRCH-03** Only active records are searched.
- **SRCH-04** Arrow keys move through the results, Enter opens one, and Esc closes the dropdown.
- **SRCH-05** When nothing matches, the dropdown says "No matches".
- **SRCH-06** A match is on any part of the text and ignores case, accented letters included ("ACME", "acme" and "cMe" all find "Acme Logistics", and "zoë" finds "ZOË PARK"). It gives the same results on SQLite and Postgres (decision 19).
