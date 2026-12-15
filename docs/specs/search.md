# Spec: Global search

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Requirements

**Global search** (top bar, on every screen):
- **SRCH-01** Pressing `/` anywhere outside a text field puts the cursor in the box.
- **SRCH-02** Typing two or more characters shows a dropdown of matching organizations, contacts and deals, grouped by type, with up to 5 of each. Matches are on name, plus email for contacts and organization name for deals.
- **SRCH-03** Only active records are searched.
- **SRCH-04** Arrow keys move through the results, Enter opens one, and Esc closes the dropdown.
- **SRCH-05** When nothing matches, the dropdown says "No matches".
