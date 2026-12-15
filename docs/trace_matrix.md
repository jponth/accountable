# Trace matrix

Every requirement in the spec (`docs/spec.md` and its area files in `docs/specs/`), the plan phase that builds it, and what proves it. A plain phase number is a phase of `docs/changes/mvp/plan.md`; `dm N` is Phase N of `docs/changes/dark-mode/plan.md`. Test names are files from each plan's Proof section; the bracketed IDs on each test there are the source for this table.

- **manual**: checked by eye or by code review, usually at hand-over (Phase 8).
- **gap**: nothing proves it yet. Decide whether to add a test or check it by hand.

When a requirement or test changes, update the bracketed IDs in the plan that owns it and this table together.

## Summary

- 119 requirements
- 97 proved by automated tests
- 22 checked by hand
- 0 gaps

## REC: Records

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| REC-01 | Every record has `id`, `is_active` (default true), `created_at` and `updated_at` | 1 | `test_db.py`, `test_api_*.py`, `organizations.spec.ts` |  |
| REC-02 | Organization | 1 | `test_api_*.py` |  |
| REC-03 | Contact | 1 | `test_db.py`, `test_api_*.py` |  |
| REC-04 | Deal | 1 | `test_db.py`, `test_api_*.py` |  |
| REC-05 | When adding or editing a deal, the main-contact picker lists the chosen... | 1, 4 | `DealForm.test.tsx` |  |
| REC-06 | Activity | 1 | `test_db.py`, `test_rules.py`, `test_api_*.py`, `activities.spec.ts` |  |

## RULE: Rules

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| RULE-01 | Stage probabilities: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won... | 1, 5 | `test_rules.py`, `stages.test.ts`, `DealForm.test.tsx`, `deals.spec.ts`, `pipeline.spec.ts` |  |
| RULE-02 | Stage change: writes a `stage_change` activity on the deal (and its main... | 1, 5 | `test_rules.py`, `pipeline.spec.ts` |  |
| RULE-03 | Won: the main contact's status becomes customer | 1 | `test_rules.py`, `test_dashboard.py`, `pipeline.spec.ts` |  |
| RULE-04 | Lost: close date becomes today | 1 | `test_rules.py` |  |
| RULE-05 | Open deal: any active deal not in Won or Lost | 1, 2 | `test_dashboard.py` |  |
| RULE-06 | Late deal: an open deal whose close date is before today | 1, 2 | `test_api_*.py`, `test_dashboard.py`, `deals.spec.ts` |  |
| RULE-07 | Expected revenue: value times probability, per deal, summed | 1, 2 | `test_api_*.py`, `test_dashboard.py`, `deals.spec.ts` |  |
| RULE-08 | Follow-up: an active activity with a follow-up date that isn't done | 1, 2 | `test_dashboard.py`, `activities.spec.ts` |  |
| RULE-09 | Pipeline order: each deal has a position within its stage | 1, 5 | `test_rules.py`, `pipeline.test.ts`, `deals.spec.ts`, `pipeline.spec.ts`, `PipelinePage.test.tsx` |  |
| RULE-10 | Asks first, and the confirmation says what else will happen ("This will also... | 1, 4 | `test_rules.py`, `ConfirmDialog.test.tsx`, `organizations.spec.ts`, `OrganizationsPage.test.tsx`, `DealDetailPage.test.tsx` |  |
| RULE-11 | An organization: it, its active contacts and its open deals become inactive,... | 1 | `test_rules.py`, `test_dashboard.py`, `organizations.spec.ts` |  |
| RULE-12 | A contact, deal or activity: only that record | 1 | `test_rules.py`, `contacts.spec.ts`, `activities.spec.ts`, `OrganizationDetailPage.test.tsx`, `ContactDetailPage.test.tsx`, `DealDetailPage.test.tsx` |  |
| RULE-13 | Activities of an inactive contact or deal stay as they are but don't show... | 1, 2 | `test_api_*.py` |  |
| RULE-14 | Reactivating: the record becomes active again with every field and link as it... | 1, 4 | `test_rules.py`, `organizations.spec.ts`, `contacts.spec.ts`, `OrganizationsPage.test.tsx`, `OrganizationDetailPage.test.tsx`, `ContactDetailPage.test.tsx`, `DealDetailPage.test.tsx` |  |
| RULE-15 | Inactive records are left out of: default table views, pickers for new links,... | 2 | `test_api_*.py`, `test_dashboard.py`, `organizations.spec.ts`, `activities.spec.ts` |  |

## APP: App shell and navigation

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| APP-01 | The app has a top bar with the product name, the five sections (Dashboard,... | 3, dm 2 | `smoke.spec.ts`, `deals.spec.ts`, `App.test.tsx` | `App.test.tsx` also proves the dark mode toggle sits after "New deal" |
| APP-02 | The URL reflects the screen, so refresh and the back button work (`/`,... | 3 | `smoke.spec.ts`, `App.test.tsx`, `ContactsPage.test.tsx` |  |
| APP-03 | The app has a light mode and a dark mode. Light mode is the default | dm 2 | `theme.spec.ts`, `theme.test.ts` | a stored value other than "dark", or blocked storage, means light |
| APP-04 | The dark mode toggle is an icon button: a moon in light mode, a sun in dark mode | dm 2 | `theme.spec.ts`, `ThemeToggle.test.tsx` | label, mouse, Enter and Space, and switching without a reload |
| APP-05 | The browser remembers the choice, with no flash of the other mode | dm 2 | `theme.spec.ts`, `theme.test.ts`, `ThemeToggle.test.tsx` | `theme.spec.ts` proves the no-flash part with the app's scripts blocked |
| APP-06 | Everything follows the mode | dm 3, dm 4 | `theme.spec.ts`, `a11y.spec.ts` | every screen, dialog, menu and state also walked by eye in dark mode (dm 4) |

## DASH: Dashboard

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| DASH-01 | Heading: today's date, with a one-line summary beside it ("2 follow-ups... | 2, 6 | `test_dashboard.py`, `DashboardPage.test.tsx` | summary counts only; the date heading is checked by eye |
| DASH-02 | Four figure tiles in one strip | 6 | `dashboard.spec.ts`, `DashboardPage.test.tsx` |  |
| DASH-03 | Revenue won this month, with the change against all of last month and a... | 2, 6 | `test_dashboard.py`, `pipeline.spec.ts`, `dashboard.spec.ts`, `DashboardPage.test.tsx` |  |
| DASH-04 | Open pipeline value, with the number of open deals and how many are late | 2, 6 | `test_dashboard.py`, `dashboard.spec.ts`, `DashboardPage.test.tsx` |  |
| DASH-05 | Expected revenue | 2, 6 | `test_dashboard.py`, `dashboard.spec.ts`, `DashboardPage.test.tsx` |  |
| DASH-06 | Deals won this month, with last month's count and a sparkline of the last 6... | 2, 6 | `test_dashboard.py`, `dashboard.spec.ts`, `DashboardPage.test.tsx` |  |
| DASH-07 | Open pipeline and expected revenue have no sparkline, because the app doesn't... | 6 | manual | by eye; the e2e checks the tiles exist but not which have sparklines |
| DASH-08 | Line chart: revenue won per month, last 6 months including this one | 2, 6 | `test_dashboard.py`, `dashboard.spec.ts`, `DashboardPage.test.tsx` |  |
| DASH-09 | Bar chart: deals won per month, last 6 months | 2, 6 | `test_dashboard.py`, `dashboard.spec.ts`, `DashboardPage.test.tsx` |  |
| DASH-10 | Sales funnel: one step per open stage, showing the value that has reached that... | 2, 6 | `test_dashboard.py`, `Funnel.test.tsx`, `dashboard.spec.ts` |  |
| DASH-11 | Follow-ups: overdue first, then upcoming | 2, 6 | `test_dashboard.py`, `format.test.ts`, `FollowUps.test.tsx`, `activities.spec.ts`, `dashboard.spec.ts` |  |
| DASH-12 | Recent activity: the latest 10 activities, including stage changes, each... | 2, 6 | `test_dashboard.py`, `dashboard.spec.ts`, `DashboardPage.test.tsx` |  |

## ORG: Organizations screen

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| ORG-01 | Table with name, industry, website, number of contacts, number of open deals,... | 2, 4 | `test_api_*.py`, `organizations.spec.ts`, `OrganizationsPage.test.tsx` |  |
| ORG-02 | Detail page: fields, contacts table, deals table, edit and deactivate | 4 | `test_api_*.py`, `OrganizationDetailPage.test.tsx` |  |

## CON: Contacts screen

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| CON-01 | Table with name, organization, job title, email, phone, status | 4 | `contacts.spec.ts`, `ContactsPage.test.tsx` |  |
| CON-02 | Status filter (All, Lead, Qualified, Customer) | 2, 4 | `test_api_*.py`, `contacts.spec.ts`, `ContactsPage.test.tsx` |  |
| CON-03 | Detail page: fields, organization link, their deals, timeline, "Log activity" | 4 | `test_api_*.py`, `contacts.spec.ts`, `activities.spec.ts`, `ContactDetailPage.test.tsx` |  |

## DEAL: Deals screen

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| DEAL-01 | Table with name, organization, main contact, stage, value, probability,... | 2, 4 | `test_api_*.py`, `deals.spec.ts`, `DealsPage.test.tsx` |  |
| DEAL-02 | A late deal's close date shows in Raspberry with a "Late" badge | 2, 4 | `deals.spec.ts`, `DealDetailPage.test.tsx`, `DealsPage.test.tsx` |  |
| DEAL-03 | Detail page: fields, links, timeline, "Log activity" | 4 | `test_api_*.py`, `deals.spec.ts`, `activities.spec.ts`, `DealDetailPage.test.tsx` |  |

## PIPE: Pipeline screen

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| PIPE-01 | Six columns | 5 | `stages.test.ts`, `pipeline.spec.ts`, `PipelinePage.test.tsx` |  |
| PIPE-02 | The board header shows the open deals' total value and expected revenue | 5 | `pipeline.test.ts`, `pipeline.spec.ts`, `PipelinePage.test.tsx` |  |
| PIPE-03 | Each column header shows its count, total value and expected revenue (for Won... | 5 | `pipeline.test.ts`, `pipeline.spec.ts`, `PipelinePage.test.tsx` |  |
| PIPE-04 | Cards show name, organization, value and close date; a late card is tinted pink... | 5 | `pipeline.spec.ts`, `PipelinePage.test.tsx` |  |
| PIPE-05 | An "Add deal" row at the bottom of each column adds a deal at that stage | 5 | `pipeline.spec.ts`, `PipelinePage.test.tsx` |  |
| PIPE-06 | Totals update the moment a card drops; the save happens behind it, and the card... | 5 | `pipeline.spec.ts`, `PipelinePage.test.tsx` |  |

## SRCH: Global search

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| SRCH-01 | Pressing `/` anywhere outside a text field puts the cursor in the box | 7 | `GlobalSearch.test.tsx`, `search.spec.ts` |  |
| SRCH-02 | Typing two or more characters shows a dropdown of matching organizations,... | 2, 7 | `test_search.py`, `GlobalSearch.test.tsx`, `search.spec.ts` |  |
| SRCH-03 | Only active records are searched | 2, 7 | `test_search.py`, `search.spec.ts` |  |
| SRCH-04 | Arrow keys move through the results, Enter opens one, and Esc closes the... | 7 | `GlobalSearch.test.tsx`, `search.spec.ts` |  |
| SRCH-05 | When nothing matches, the dropdown says "No matches" | 7 | `GlobalSearch.test.tsx`, `search.spec.ts` |  |

## TBL: Every table

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| TBL-01 | A search box that matches any text column | 3 | `DataTable.test.tsx`, `organizations.spec.ts` |  |
| TBL-02 | Columns sort by clicking the heading; a second click reverses the sort | 3 | `DataTable.test.tsx`, `organizations.spec.ts`, `DealsPage.test.tsx` |  |
| TBL-03 | "New" button, plus Edit and Deactivate on each row | 3 | `organizations.spec.ts`, `contacts.spec.ts`, `OrganizationsPage.test.tsx`, `ContactsPage.test.tsx`, `DealsPage.test.tsx` |  |
| TBL-04 | "Show inactive" toggle | 3 | `DataTable.test.tsx`, `organizations.spec.ts` |  |
| TBL-05 | Clicking a row opens its detail page | 3 | `DataTable.test.tsx`, `contacts.spec.ts` |  |

## TL: Timelines

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| TL-01 | Newest first | 3 | `test_api_*.py`, `Timeline.test.tsx`, `activities.spec.ts` |  |
| TL-02 | Each entry shows its type icon, description, date and time, and follow-up date... | 3 | `Timeline.test.tsx` |  |
| TL-03 | Note, call and email entries have Edit and Deactivate | 3 | `Timeline.test.tsx`, `activities.spec.ts`, `ContactDetailPage.test.tsx` |  |

## FORM: Forms

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| FORM-01 | Add and edit open in a dialog, with required fields marked and errors shown... | 3 | `RecordDialog.test.tsx`, `organizations.spec.ts` |  |
| FORM-02 | Esc closes the dialog | 3 | `RecordDialog.test.tsx` |  |
| FORM-03 | Saving shows a short confirmation ("Deal saved") | 3 | `organizations.spec.ts`, `deals.spec.ts`, `activities.spec.ts`, `OrganizationsPage.test.tsx`, `ContactDetailPage.test.tsx`, `DealsPage.test.tsx` | the e2e specs wait on the \"Organization saved\", \"Deal saved\" and \"Follow-up done\" toasts |

## SEED: Sample data

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| SEED-01 | Seeded when the database is new, and by `npm run seed` | 1 | `test_seed.py`, `smoke.spec.ts` | "seeded when new" via the e2e fresh database; `npm run seed` via `test_seed.py` |
| SEED-02 | Dates are relative to the day it runs | 1 | `test_seed.py` | `test_seed_works_on_awkward_days` seeds on the 1st, the 31st and Dec 31 |
| SEED-03 | About 15 organizations across at least 6 industries (software, manufacturing,... | 1 | `test_seed.py` |  |
| SEED-04 | About 50 contacts at every status, most linked to an organization | 1 | `test_seed.py` |  |
| SEED-05 | About 40 deals | 1 | `test_seed.py` |  |
| SEED-06 | Every stage has at least 3 | 1 | `test_seed.py` |  |
| SEED-07 | Won deals are spread over the last 6 months, enough that both charts show a... | 1 | `test_seed.py` |  |
| SEED-08 | Open deals have close dates over the next 3 months | 1 | `test_seed.py` | `test_deals_shape` |
| SEED-09 | At least 4 are late | 1 | `test_seed.py` |  |
| SEED-10 | Values range from $2,000 to $150,000 | 1 | `test_seed.py` |  |
| SEED-11 | About 150 activities across contacts and deals, including stage-change entries... | 1 | `test_seed.py` |  |
| SEED-12 | One inactive organization (with its contacts and open deals cascaded, and at... | 1 | `test_seed.py` |  |

## NFR: Non-functional

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| NFR-01 | Runs with `npm run dev`; no internet needed after install | 0, 8 | `smoke.spec.ts` | the "no internet" part is checked by hand with the network off |
| NFR-02 | Every screen loads, and every action responds, in under a second with the... | 2 | `test_speed.py`, `smoke.spec.ts` |  |
| NFR-03 | Keyboard: every action can be done by keyboard, focus is always visible,... | 7 | `RecordDialog.test.tsx`, `pipeline.spec.ts`, `a11y.spec.ts`, `PipelinePage.test.tsx` |  |
| NFR-04 | Text contrast is at least 4.5:1, or 3:1 for large text | 7, dm 1 | `a11y.spec.ts`, `tokens.test.ts` | axe runs in both modes; `tokens.test.ts` checks every text and background token pair in both modes |
| NFR-05 | No errors in the browser console | 7 | every e2e spec (console check in `fixtures.ts`) |  |

## FEEL: Feel

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| FEEL-01 | Calm, confident, and focused on data, at a fairly dense, analyst-style density | 8, dm 4 | manual | by eye at hand-over, against the C mockups; dark mode by eye in dm 4 |

## TYPE: Typography

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| TYPE-01 | Fonts are bundled with `@fontsource` | 0 | manual | start the app with the network off; fonts still load |
| TYPE-02 | Fonts and sizes follow this table | 0 | manual | by eye at hand-over, against the C mockups |
| TYPE-03 | Money always shows its currency: `$12,500` in tables and cards, and `$1.2M` /... | 3 | `format.test.ts` |  |

## COL: Colors

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| COL-01 | Color tokens | 0, dm 1 | `tokens.test.ts` | light and dark values match the spec table; no color outside `tokens.css`; light mode compared with the pre-dark-mode screenshots by eye |
| COL-02 | Contact status: Lead uses Cerulean, Qualified uses Marigold, and Customer uses... | 3, dm 4 | manual | by eye at hand-over, and in dark mode in dm 4 |
| COL-03 | Chart series follow the brand order: Sea Green, Marigold, Coral, Cerulean,... | 6 | manual | by eye at hand-over |
| COL-04 | The revenue line is Sea Green, with a light solid fill under it (no gradient) | 6, dm 3 | `chartTheme.test.ts`, `theme.spec.ts` | chart colors come from the tokens; the fill by eye |
| COL-05 | Brand fills are the same in both modes, and so is the text on them | dm 1 | `tokens.test.ts` | that stage colors carry no text, by code review |
| COL-06 | Shadows, focus ring and the dialog scrim are tokens too | dm 1 | `tokens.test.ts` | the focus ring color also in `a11y.spec.ts` |
| COL-07 | In dark mode, charts keep their series colors | dm 3 | `theme.spec.ts`, `chartTheme.test.ts` | tooltips and the current month's bar by eye in dm 4 |

## SURF: Surfaces and shapes

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| SURF-01 | Panels and cards: white, 12px rounded corners, no outline, a very soft shadow... | 0, dm 4 | manual | by eye at hand-over, and in dark mode in dm 4 |
| SURF-02 | Table rows are separated by alternate `soft` row backgrounds with rounded ends,... | 3 | manual | by eye at hand-over |
| SURF-03 | Buttons are 10px rounded | 3, dm 4 | manual | by eye at hand-over, and in dark mode in dm 4 |
| SURF-04 | Status pills are fully rounded with 12px text | 3, dm 4 | manual | by eye at hand-over, and in dark mode in dm 4 |
| SURF-05 | Gradients are not used | 0 | manual | by eye, plus a search of the CSS for `gradient` |

## LAY: Layout

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| LAY-01 | Top bar: sits straight on the page background, with no panel behind it | 0, dm 2 | `App.test.tsx` | the toggle's place by test; the rest by eye at hand-over |
| LAY-02 | Content: max width 1440px, 32px side padding, 18px gap between panels | 0 | manual | by eye at hand-over |
| LAY-03 | Dashboard | 6, dm 4 | manual | by eye, against `c-ledger-dashboard.png`; dark mode in `docs/changes/dark-mode/dashboard-dark.png` |
| LAY-04 | List pages: title on the left with the "New" button on the right | 4 | manual | by eye at hand-over |
| LAY-05 | Detail pages: a header panel with name, key facts and actions | 4 | manual | by eye at hand-over |
| LAY-06 | Pipeline: the open totals sit top right above the board | 5, dm 4 | manual | by eye, against `c-ledger-pipeline.png`; dark mode, including a lifted card, in dm 4 |

## LIB: Components and libraries

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| LIB-01 | React Router for screens, and TanStack Query for fetching data and refreshing... | 3 | manual | code review: `frontend/package.json` and imports |
| LIB-02 | TanStack Table for sorting and searching tables | 3 | manual | code review: `frontend/package.json` and imports |
| LIB-03 | Recharts for the line chart, bar chart and sparklines | 6 | manual | code review: `frontend/package.json` and imports |
| LIB-04 | dnd-kit (core and sortable) for the pipeline, with its keyboard sensor | 5 | `pipeline.spec.ts` | `package.json` shows dnd-kit; the keyboard sensor is proved by the e2e |
| LIB-05 | Radix UI primitives for dialogs, menus, toggles and checkboxes, so focus... | 3 | manual | code review: `frontend/package.json` and imports |
| LIB-06 | Sonner for the short save confirmations | 3 | manual | code review: `frontend/package.json` and imports |
| LIB-07 | lucide-react icons: note, call and email types, nav items and row actions | 3 | manual | code review: `frontend/package.json` and imports |

## STATE: States

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| STATE-01 | Loading: grey skeleton blocks shaped like the content, never a spinner on its... | 7, dm 4 | `DealsPage.test.tsx`, `DashboardPage.test.tsx`, `PipelinePage.test.tsx` | every screen uses the same skeleton components; dark mode by eye in dm 4 |
| STATE-02 | Empty: a short line in Instrument Serif and a button to add the first record... | 7 | `DealsPage.test.tsx`, `OrganizationsPage.test.tsx`, `ContactsPage.test.tsx` | every screen uses `EmptyState` |
| STATE-03 | Error: a plain message in a Raspberry-tinted panel with a "Try again" button | 7, dm 4 | `DealsPage.test.tsx`, `OrganizationsPage.test.tsx`, `OrganizationDetailPage.test.tsx`, `ContactsPage.test.tsx`, `ContactDetailPage.test.tsx`, `DealDetailPage.test.tsx`, `DashboardPage.test.tsx`, `PipelinePage.test.tsx` | every screen uses `ErrorPanel`; dark mode by eye in dm 4 |
| STATE-04 | Inactive rows: shown only with the toggle on | 3 | `DataTable.test.tsx`, `organizations.spec.ts`, `OrganizationsPage.test.tsx` |  |
