# Trace matrix

Every requirement in the spec (`docs/spec.md` and its area files in `docs/specs/`), the plan phase that builds it, and what proves it. A plain phase number is a phase of `docs/changes/mvp/plan.md`; `dm N` is Phase N of `docs/changes/dark-mode/plan.md`; `mu N` is Phase N of `docs/changes/multi-user/plan.md`. Test names are files from each plan's Proof section; the bracketed IDs on each test there are the source for this table.

- **manual**: checked by eye or by code review, usually at hand-over (Phase 8).
- **gap**: nothing proves it yet. Decide whether to add a test or check it by hand.

When a requirement or test changes, update the bracketed IDs in the plan that owns it and this table together.

## Summary

- 177 requirements
- 153 proved by automated tests (some also checked by hand)
- 24 checked by hand only
- 0 gaps

## REC: Records

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| REC-01 | Every record has `id`, `is_active`, `created_at`, `updated_at`, `created_by` and `updated_by` | 1, mu 1 | `test_db.py`, `test_api_*.py`, `test_migrations.py`, `test_who.py`, `organizations.spec.ts` | `test_migrations.py`: an MVP file keeps its rows, credited to Sample data |
| REC-02 | Organization | 1 | `test_api_*.py` |  |
| REC-03 | Contact | 1 | `test_db.py`, `test_api_*.py` |  |
| REC-04 | Deal, value 0 to 1,000,000,000 | 1 | `test_db.py`, `test_api_*.py`, `RecordDialog.test.tsx`, manual | `test_postgres.py` (billion-dollar deals save and total on Postgres) runs only with `npm run test:postgres` |
| REC-05 | When adding or editing a deal, the main-contact picker lists the chosen... | 1, 4 | `DealForm.test.tsx` |  |
| REC-06 | Activity | 1 | `test_db.py`, `test_rules.py`, `test_api_*.py`, `activities.spec.ts` |  |
| REC-08 | Delivery: one per deal, project manager, no `is_active` | pd 1 | `test_db.py`, `test_migrations.py`, `test_rules_deliveries.py` |  |
| REC-09 | Delivery update: stage, percentage 0 to 100, date reported | pd 1 | `test_db.py`, `test_migrations.py`, `test_api_deliveries.py` |  |
| REC-10 | Delivery stage: name unique ignoring case; five starting names by Sample data | pd 1 | `test_db.py`, `test_migrations.py`, `test_rules_deliveries.py`, manual | accented capitals on Postgres by `test_postgres.py`, with `npm run test:postgres` |

## RULE: Rules

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| RULE-01 | Stage probabilities: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won... | 1, 5 | `test_rules.py`, `stages.test.ts`, `DealForm.test.tsx`, `deals.spec.ts`, `pipeline.spec.ts` |  |
| RULE-02 | Stage change: writes a `stage_change` activity on the deal (and its main... | 1, 5 | `test_rules.py`, `pipeline.spec.ts` |  |
| RULE-03 | Won: the main contact's status becomes customer | 1 | `test_rules.py`, `test_dashboard.py`, `pipeline.spec.ts` |  |
| RULE-04 | Lost: close date becomes today | 1 | `test_rules.py` |  |
| RULE-05 | Open deal: any active deal not in Won or Lost | 1, 2 | `test_dashboard.py` |  |
| RULE-06 | Late deal: an open deal whose close date is before today | 1, 2 | `test_api_*.py`, `test_dashboard.py`, `deals.spec.ts` |  |
| RULE-07 | Expected revenue: value times probability, per deal, summed | 1, 2 | `test_api_*.py`, `test_dashboard.py`, `deals.spec.ts`, manual | past a 32-bit integer on Postgres by `test_postgres.py`, with `npm run test:postgres` |
| RULE-08 | Follow-up: an active activity with a follow-up date that isn't done | 1, 2 | `test_dashboard.py`, `activities.spec.ts` |  |
| RULE-09 | Pipeline order: each deal has a position within its stage | 1, 5 | `test_rules.py`, `pipeline.test.ts`, `deals.spec.ts`, `pipeline.spec.ts`, `PipelinePage.test.tsx` |  |
| RULE-10 | Asks first, and the confirmation says what else will happen ("This will also... | 1, 4 | `test_rules.py`, `ConfirmDialog.test.tsx`, `organizations.spec.ts`, `OrganizationsPage.test.tsx`, `DealDetailPage.test.tsx` |  |
| RULE-11 | An organization: it, its active contacts and its open deals become inactive,... | 1 | `test_rules.py`, `test_dashboard.py`, `organizations.spec.ts` |  |
| RULE-12 | A contact, deal or activity: only that record | 1 | `test_rules.py`, `contacts.spec.ts`, `activities.spec.ts`, `OrganizationDetailPage.test.tsx`, `ContactDetailPage.test.tsx`, `DealDetailPage.test.tsx` |  |
| RULE-13 | Activities of an inactive contact or deal stay as they are but don't show... | 1, 2 | `test_api_*.py` |  |
| RULE-14 | Reactivating: the record becomes active again with every field and link as it... | 1, 4 | `test_rules.py`, `organizations.spec.ts`, `contacts.spec.ts`, `OrganizationsPage.test.tsx`, `OrganizationDetailPage.test.tsx`, `ContactDetailPage.test.tsx`, `DealDetailPage.test.tsx` |  |
| RULE-15 | Inactive records are left out of: default table views, pickers for new links,... | 2 | `test_api_*.py`, `test_dashboard.py`, `organizations.spec.ts`, `activities.spec.ts` |  |
| RULE-16 | Who: adding sets `created_by` and `updated_by` to the signed-in user; any change sets `updated_by`, including stage-change entries, won to customer and the cascade | mu 1 | `test_who.py`, `who.spec.ts` |  |
| RULE-17 | Which deals have a delivery row: every active Won deal, plus every active deal with a delivery | pd 1, pd 3 | `test_rules_deliveries.py`, `test_api_deliveries.py`, `test_seed.py`, `deliveries.spec.ts` |  |
| RULE-18 | Delivery status: Not started, Started, Work in progress, Completed, worked out from the active updates | pd 1, pd 2 | `test_rules_deliveries.py`, `deliveryStatus.test.ts`, `deal-delivery.spec.ts` |  |
| RULE-19 | Update order: date reported, then when added | pd 1, pd 3 | `test_rules_deliveries.py`, `DeliveryDetailPage.test.tsx`, `deliveries.spec.ts`, manual | ties on one date on Postgres by `test_postgres.py`, with `npm run test:postgres` |
| RULE-20 | Percentage never goes down, when adding, editing and reactivating | pd 1, pd 2 | `test_rules_deliveries.py`, `test_api_deliveries.py`, `DeliveryUpdateDialog.test.tsx`, `deal-delivery.spec.ts`, `deliveries.spec.ts` |  |
| RULE-21 | Date reported can't be after today | pd 1, pd 2 | `test_rules_deliveries.py`, `test_api_deliveries.py`, `DeliveryUpdateDialog.test.tsx` |  |
| RULE-22 | An update needs a project manager | pd 1, pd 2 | `test_rules_deliveries.py`, `test_api_deliveries.py`, `DealDetailPage.test.tsx`, `DeliveryDetailPage.test.tsx`, `deal-delivery.spec.ts` |  |
| RULE-23 | A deal that leaves Won keeps its delivery, shown with its stage | pd 1, pd 3 | `test_rules_deliveries.py`, `test_api_deliveries.py`, `DealDetailPage.test.tsx`, `deliveries.spec.ts` |  |
| RULE-24 | Reactivating an update that would break RULE-20 is refused | pd 1, pd 3 | `test_rules_deliveries.py`, `test_api_deliveries.py`, `DeliveryDetailPage.test.tsx`, `deliveries.spec.ts` |  |
| RULE-25 | Who: the first project manager sets created_by, a change sets updated_by; updates don't change the delivery's | pd 1, pd 3 | `test_rules_deliveries.py`, `test_who.py`, `deliveries.spec.ts` |  |
| RULE-26 | No timeline entries for delivery changes | pd 1 | `test_rules_deliveries.py` |  |

## APP: App shell and navigation

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| APP-01 | The app has a top bar with the product name, the six sections, a global search box, a "New deal" button and the user menu | 3, dm 2, mu 3, pd 3 | `smoke.spec.ts`, `deals.spec.ts`, `App.test.tsx`, `user-menu.spec.ts` | `App.test.tsx` also proves the user menu sits after "New deal" |
| APP-02 | The URL reflects the screen, so refresh and the back button work (`/`,... | 3, pd 3 | `smoke.spec.ts`, `App.test.tsx`, `ContactsPage.test.tsx` | `/deliveries` and `/deliveries/:dealId` by `App.test.tsx` and `smoke.spec.ts` |
| APP-03 | Light, dark, and a theme choice of Light, Dark or System; System is the default | dm 2, mu 3 | `theme.spec.ts`, `theme.test.ts` | nothing stored, an unknown value or blocked storage means System |
| APP-04 | The theme is chosen in the user menu and switches at once; on System, a device change switches too | dm 2, mu 3 | `theme.spec.ts`, `theme.test.ts`, `UserMenu.test.tsx` | `page.emulateMedia` switches the device with no reload |
| APP-05 | The browser remembers the choice, through refresh, restart and signing out, with no flash, including on System | dm 2, mu 3 | `theme.spec.ts`, `theme.test.ts` | `theme.spec.ts` proves the no-flash part with the app's scripts blocked, for a stored Dark and for System on a dark device |
| APP-06 | Everything follows the mode, the sign-in screen and user menu included | dm 3, dm 4, mu 3 | `theme.spec.ts`, `a11y.spec.ts` | every screen, dialog, menu and state also walked by eye in dark mode (dm 4); sign-in and the menu by ui-check (mu 3) |
| APP-07 | The user menu: initials button labelled "Account menu for <name>", with name and email, Theme (Light, Dark, System) and Sign out | mu 3 | `UserMenu.test.tsx`, `user-menu.spec.ts`, `App.test.tsx` |  |
| APP-08 | Initials from the name, or the first letter of an email | mu 3 | `initials.test.ts`, `user-menu.spec.ts` |  |
| APP-09 | The menu works by keyboard: Enter or Space opens, arrows move, Enter picks, Esc closes and returns focus | mu 3 | `UserMenu.test.tsx`, `user-menu.spec.ts` |  |

## AUTH: Sign-in and users

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| REC-07 | User: id, name, email, last_seen_at; kept by the app from sign-in | mu 1 | `test_auth.py`, `test_db.py`, `test_migrations.py`, manual | a long name or email on Postgres by `test_postgres.py`, with `npm run test:postgres` |
| AUTH-01 | Signed out, every page shows sign-in at its own URL, and lands there after | mu 1 | `App.test.tsx`, `auth.spec.ts` |  |
| AUTH-02 | The sign-in screen: wordmark, email, password, "Sign in"; no sign-up or reset | mu 1 | `SignInPage.test.tsx`, `auth.spec.ts` |  |
| AUTH-03 | A wrong email or password: one message, keeps the email, clears the password | mu 1 | `SignInPage.test.tsx`, `auth.test.ts`, `test_auth.py`, `auth.spec.ts` |  |
| AUTH-04 | "Signing in..." and can't be pressed twice | mu 1 | `SignInPage.test.tsx` |  |
| AUTH-05 | Signing in lasts across refreshes and restarts | mu 1 | `auth.test.ts`, `auth.spec.ts`, `test_auth.py` | Supabase's renewal by supabase-js, mocked in `auth.test.ts` |
| AUTH-06 | When the session ends or the API refuses the token, back to sign-in at the same URL | mu 1 | `auth.test.ts`, `client.test.ts`, `App.test.tsx`, `auth.spec.ts` |  |
| AUTH-07 | Sign out clears every record the browser holds; the next person never sees the last one's data | mu 1, mu 3 | `auth.test.ts`, `UserMenu.test.tsx`, `user-menu.spec.ts` | `user-menu.spec.ts` checks every request after Sam signs in carries Sam's token |
| AUTH-08 | Every API route refuses without a valid token; only the built files, health, sign-in settings and local sign-in answer | mu 1 | `test_auth.py`, `test_serving.py`, `client.test.ts`, `auth.spec.ts` | the routes come from the OpenAPI list, so new ones are covered; Supabase's Data API gets no table: `test_postgres.py`, with `npm run test:postgres`, and on the live project by hand (manual) |
| AUTH-09 | The user comes only from the checked token | mu 1 | `test_auth.py` |  |
| AUTH-10 | Detail pages show who added it and who last changed it, and when | mu 1, pd 3 | `AddedBy.test.tsx`, the four `*DetailPage.test.tsx`, `test_who.py`, `who.spec.ts`, `deliveries.spec.ts` | a delivery only once a project manager is assigned |
| AUTH-11 | Each timeline entry, recent-activity row and delivery update shows who added it | mu 1, pd 3 | `Timeline.test.tsx`, `DashboardPage.test.tsx`, `DeliveryDetailPage.test.tsx`, `test_who.py`, `who.spec.ts`, `deliveries.spec.ts` |  |
| AUTH-12 | Local mode: Alex Morgan and Sam Patel, password `local-only` | mu 1 | `test_auth.py`, `auth.test.ts`, every e2e spec (signed in by `global-setup.ts`) |  |
| AUTH-13 | A "Local mode" tag beside the wordmark on every screen, sign-in included | mu 1 | `SignInPage.test.tsx`, `App.test.tsx`, `auth.spec.ts` |  |
| AUTH-14 | An anonymous Supabase session's token is refused | mu 1 | `test_auth.py`, manual | the Supabase project's sign-up and anonymous settings checked by hand (mu 1) |
| AUTH-15 | Signing keys unreachable or unusable: a 503, not a 401; the app still starts; the browser retries and keeps its session | mu 1 | `test_auth.py`, `auth.test.ts` |  |
| AUTH-16 | Tabs share one session: another tab follows a sign-out or a sign-in as someone else, and never sends a request under the changed session | mu 1 | `auth.test.ts`, `client.test.ts`, `user-menu.spec.ts` |  |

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
| DASH-12 | Recent activity: the latest 10 activities, including stage changes, each linking to its record and showing who added it | 2, 6, mu 1 | `test_dashboard.py`, `test_who.py`, `dashboard.spec.ts`, `DashboardPage.test.tsx`, `who.spec.ts` |  |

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
| DEAL-04 | A Won deal, or one with a delivery, shows a Delivery panel with its status, project manager, latest update and actions | pd 2 | `DealDetailPage.test.tsx`, `test_api_deliveries.py`, `deal-delivery.spec.ts`, `a11y.spec.ts` |  |

## DLV: Deliveries screen

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| DLV-01 | Table: deal name, status, project manager, stage, percentage, date reported | pd 1, pd 3 | `test_api_deliveries.py`, `DeliveriesPage.test.tsx`, `deliveries.spec.ts` |  |
| DLV-02 | Status as a pill; sorts in progress order; starts sorted that way, then by name | pd 3 | `deliveryStatus.test.ts`, `DeliveriesPage.test.tsx`, `deliveries.spec.ts` |  |
| DLV-03 | A deal that isn't Won shows "Now in <stage>" beside its name | pd 3 | `test_api_deliveries.py`, `DeliveriesPage.test.tsx`, `deliveries.spec.ts` |  |
| DLV-04 | Search matches every column as shown | pd 3 | `DataTable.test.tsx`, `DeliveriesPage.test.tsx`, `deliveries.spec.ts` |  |
| DLV-05 | No New button; a row's menu has Assign or Change project manager, and Add update | pd 3 | `DataTable.test.tsx`, `DeliveriesPage.test.tsx`, `deliveries.spec.ts` |  |
| DLV-06 | Show inactive adds inactive deals' deliveries, with no Reactivate | pd 3 | `test_api_deliveries.py`, `DataTable.test.tsx`, `DeliveriesPage.test.tsx`, `deliveries.spec.ts` |  |
| DLV-07 | The empty state reads "No won deals to deliver yet" | pd 3 | `DeliveriesPage.test.tsx` |  |
| DLV-08 | Detail page: header, details, updates latest first with Edit, Deactivate and Show inactive | pd 1, pd 3 | `test_api_deliveries.py`, `DeliveryDetailPage.test.tsx`, `deliveries.spec.ts`, `a11y.spec.ts` |  |
| DLV-09 | The project manager dialog: one required field, "Project manager saved" | pd 1, pd 2 | `test_api_deliveries.py`, `ProjectManagerDialog.test.tsx`, `deal-delivery.spec.ts`, `deliveries.spec.ts` |  |
| DLV-10 | The update dialog: Stage (a list that takes typing), percentage, date (today by default); "Update saved" | pd 1, pd 2 | `test_api_deliveries.py`, `DeliveryUpdateDialog.test.tsx`, `DeliveryStagePicker.test.tsx`, `deal-delivery.spec.ts`, `a11y.spec.ts` |  |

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
| SRCH-02 | Typing two or more characters shows a dropdown of matching organizations,... | 2, 7, mu 2 | `test_search.py`, `GlobalSearch.test.tsx`, `search.spec.ts` |  |
| SRCH-03 | Only active records are searched | 2, 7, mu 2 | `test_search.py`, `search.spec.ts` |  |
| SRCH-04 | Arrow keys move through the results, Enter opens one, and Esc closes the... | 7 | `GlobalSearch.test.tsx`, `search.spec.ts` |  |
| SRCH-05 | When nothing matches, the dropdown says "No matches" | 7 | `GlobalSearch.test.tsx`, `search.spec.ts` |  |
| SRCH-06 | A match is on any part of the text and ignores case, accented letters included, the same on SQLite and Postgres | mu 2 | `test_search.py`, `search.spec.ts`, manual | `test_search.py` checks the Postgres SQL is `lower() LIKE lower()`; `test_search_postgres.py` needs `ACCOUNTABLE_TEST_POSTGRES_URL`, so it isn't part of `npm run check` or CI: run by hand on Postgres 17 on 2026-12-15, all passing |

## TBL: Every table

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| TBL-01 | A search box that matches any text column | 3, pd 3 | `DataTable.test.tsx`, `organizations.spec.ts` |  |
| TBL-02 | Columns sort by clicking the heading; a second click reverses the sort | 3, pd 3 | `DataTable.test.tsx`, `organizations.spec.ts`, `DealsPage.test.tsx` |  |
| TBL-03 | "New" button, plus Edit and Deactivate on each row | 3 | `organizations.spec.ts`, `contacts.spec.ts`, `OrganizationsPage.test.tsx`, `ContactsPage.test.tsx`, `DealsPage.test.tsx` |  |
| TBL-04 | "Show inactive" toggle | 3, pd 3 | `DataTable.test.tsx`, `organizations.spec.ts` |  |
| TBL-05 | Clicking a row opens its detail page | 3 | `DataTable.test.tsx`, `contacts.spec.ts` |  |

## TL: Timelines

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| TL-01 | Newest first | 3 | `test_api_*.py`, `Timeline.test.tsx`, `activities.spec.ts` |  |
| TL-02 | Each entry shows its type icon, description, date and time, who added it, and follow-up date if any, marked when overdue | 3, mu 1 | `Timeline.test.tsx`, `who.spec.ts`, `test_api_activities.py` |  |
| TL-03 | Note, call and email entries have Edit and Deactivate | 3 | `Timeline.test.tsx`, `activities.spec.ts`, `ContactDetailPage.test.tsx` |  |

## FORM: Forms

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| FORM-01 | Add and edit open in a dialog, with required fields marked and errors shown... | 3 | `RecordDialog.test.tsx`, `organizations.spec.ts`, `ProjectManagerDialog.test.tsx`, `DeliveryUpdateDialog.test.tsx` |  |
| FORM-02 | Esc closes the dialog | 3 | `RecordDialog.test.tsx`, `ProjectManagerDialog.test.tsx`, `DeliveryUpdateDialog.test.tsx` |  |
| FORM-03 | Saving shows a short confirmation ("Deal saved") | 3 | `organizations.spec.ts`, `deals.spec.ts`, `activities.spec.ts`, `OrganizationsPage.test.tsx`, `ContactDetailPage.test.tsx`, `DealsPage.test.tsx`, `ProjectManagerDialog.test.tsx`, `DeliveryUpdateDialog.test.tsx` | the e2e specs wait on the \"Organization saved\", \"Deal saved\" and \"Follow-up done\" toasts |

## SEED: Sample data

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| SEED-01 | Seeded when the database is new, local or on Supabase, and by `npm run seed`, which resets the local file only | 1, mu 1 | `test_seed.py`, `test_migrations.py`, `smoke.spec.ts` | the seed refuses Postgres and uses the local file whatever `.env` holds; Supabase's one seed checked by hand (mu 1) |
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
| SEED-13 | Every sample record and activity, deliveries included, is added by "Sample data" | mu 1, pd 1 | `test_seed.py`, `test_migrations.py`, `who.spec.ts` |  |
| SEED-14 | Deliveries for the won deals: about a third Not started, a few Started, most Work in progress, 2 Completed, dated after the close date | pd 1 | `test_seed.py`, `deliveries.spec.ts` | the seed was also checked at 58 different "today"s by hand during Build |

## NFR: Non-functional

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| NFR-01 | Runs with `npm run dev`: against Supabase with the settings, in local mode without them | 0, 8, mu 1 | `smoke.spec.ts`, manual | the e2e runs are local mode; Supabase sign-in by hand (mu 1); "no internet" by hand with the network off |
| NFR-02 | Every screen loads, and every action responds, in under a second, here and on Render once awake | 2, mu 1, pd 1 | `test_speed.py`, `smoke.spec.ts`, manual | signed in; the delivery routes too; Render by hand |
| NFR-03 | Keyboard: every action can be done by keyboard, focus is always visible,... | 7, pd 2 | `RecordDialog.test.tsx`, `pipeline.spec.ts`, `a11y.spec.ts`, `PipelinePage.test.tsx`, `DeliveryStagePicker.test.tsx`, `DeliveryUpdateDialog.test.tsx` | the stage list by arrows, Enter and Esc; Esc closes the list before the dialog |
| NFR-04 | Text contrast is at least 4.5:1, or 3:1 for large text | 7, dm 1 | `a11y.spec.ts`, `tokens.test.ts` | axe runs in both modes; `tokens.test.ts` checks every text and background token pair in both modes |
| NFR-05 | No errors in the browser console, apart from a named request a test expects to be refused | 7 | every e2e spec (console check in `fixtures.ts`), `console-check.spec.ts` | `console-check.spec.ts` shows any other error still fails a test |
| NFR-06 | One web service on Render: FastAPI serves the built frontend and the API, migrations at every start, `render.yaml` | mu 1, pd 1 | `test_serving.py`, `test_migrations.py`, `test_db.py`, manual | the deployed app by hand; `test_postgres.py` (migrations, sample data and the main routes on Postgres, also through a transaction pooler) needs `ACCOUNTABLE_TEST_POSTGRES_URL` and was run by hand on 2026-12-15 and 2026-12-16 (with the delivery tables); `test_db.py` checks no prepared statements for Supabase's pooler |
| NFR-07 | On Render, the app refuses to start without all three settings | mu 1 | `test_settings.py` |  |
| NFR-08 | Three settings, all or none, never in the repo; names the missing ones | mu 1 | `test_settings.py`, manual | `render.yaml` holds no values: by review |
| NFR-09 | The built app runs here as Render runs it, with one command | mu 1 | manual | `npm start` with the real `.env` |
| NFR-10 | `npm run check` and CI always run in local mode and never touch Supabase | mu 1 | `test_settings.py`, manual | Supabase logs checked by hand during a run with `.env` present |
| NFR-11 | Every unit test under a second | mu 1, mu 2, mu 3 | manual | slowest durations recorded in STATUS |

## FEEL: Feel

| ID | Requirement | Phase | Proved by | Notes |
|---|---|---|---|---|
| FEEL-01 | Calm, confident, and focused on data, at a fairly dense, analyst-style density; usable down to 1024px | 8, dm 4, pd 3 | `smoke.spec.ts`, manual | the top bar's fit, with six tabs, at 1024, 1100, 1101, 1181, 1260, 1261, 1380, 1381 and 1440px by test; the rest by eye at hand-over, against the C mockups; dark mode by eye in dm 4 |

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
| COL-08 | Delivery status as a tinted pill, with no new tokens | pd 2 | `DeliveryStatusPill.test.tsx`, `a11y.spec.ts`, manual | the colors by ui-check in both modes |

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
| LAY-01 | Top bar: on the page background; wordmark, Local mode tag, tabs, search, New deal, user menu circle; one line down to 1024px | 0, dm 2, mu 3, pd 3 | `App.test.tsx`, `smoke.spec.ts`, manual | the order and the tag by test; one line, inside the page, at 1024 to 1440px by `smoke.spec.ts`; the look by eye and ui-check |
| LAY-02 | Content: max width 1440px, 32px side padding, 18px gap between panels | 0 | manual | by eye at hand-over |
| LAY-03 | Dashboard | 6, dm 4 | manual | by eye, against `c-ledger-dashboard.png`; dark mode in `docs/changes/dark-mode/dashboard-dark.png` |
| LAY-04 | List pages: title on the left with the "New" button on the right | 4 | manual | by eye at hand-over |
| LAY-05 | Detail pages: a header panel with name, who added and changed it, key facts and actions | 4, mu 1 | `AddedBy.test.tsx`, manual | the look by eye at hand-over |
| LAY-06 | Pipeline: the open totals sit top right above the board | 5, dm 4 | manual | by eye, against `c-ledger-pipeline.png`; dark mode, including a lifted card, in dm 4 |
| LAY-07 | Sign-in screen: one centered panel with wordmark, tagline, fields, button; error panel; note below | mu 1 | `SignInPage.test.tsx`, manual | the look by ui-check |
| LAY-08 | User menu: a 240px panel menu under the button, groups spaced apart | mu 3 | manual | by ui-check in both modes |
| LAY-09 | Deliveries: the list as LAY-04 with a 64px percentage bar; the detail page as LAY-05 with a striped list of updates | pd 3 | manual | by eye and ui-check in both modes |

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
