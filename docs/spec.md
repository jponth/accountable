# Spec: Accountable

This is the description of Accountable as it stands today: what it does, how it behaves and how it looks. It is the authority on the product. The stack, the API and the rest of the technical design are in `docs/TECH_STACK.md`. Each change to the product has its own folder in `docs/changes/`, and a change brings this spec up to date as part of its work.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well, and feels sharp, modern and professional.

It has five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. It keeps four kinds of record: organizations, contacts, deals and activities. Nothing is ever deleted; any record can be made inactive and reactivated later.

### Users

- One salesperson, using Accountable on their own computer every day.
- It doubles as a course project and demo, so it has to work and look great with the sample data.
- No other systems are involved.

### Constraints

- Built with the technology in `docs/TECH_STACK.md`.
- Runs locally with one documented command on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh and after the app restarts.
- One documented command resets the data to the sample data.

### Not in the product

Sign-in, user accounts or several users; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; permanently deleting records; choosing the dashboard's date range; making Accountable available beyond the computer it runs on.

## Decisions

Choices behind the requirements below, kept so the reasons aren't lost. Each stands until a change replaces it.

1. **Deactivating an organization keeps its revenue history.** The cascade reaches only its open deals. Its Won and Lost deals stay active and keep counting in the dashboard's monthly charts, and their organization shows as inactive wherever they appear. A won deal made inactive on its own still drops out of the figures, which is how you'd remove one entered by mistake.
2. **Reactivating an organization knows which records went inactive with it.** Each contact and deal stores `deactivated_with_org_id`, set during the cascade and cleared when the record is reactivated, so a contact deactivated on its own stays inactive.
3. **Brand fills with white text only at large sizes.** White on Cerulean (3.96:1) and white on Raspberry (3.62:1) are below the 4.5:1 that NFR-04 needs for normal text. Those fills keep white text only at 18px bold or larger. Smaller badges and text use darker shades (see Colors).
4. **Six stages, five brand colors.** The four open stages get the brand's series order (Sea Green, Marigold, Coral, Cerulean), Won is `ink` (Midnight, or Sea Mist in dark mode) and Lost is a neutral grey. Raspberry stays free for "late" and "overdue". Won doesn't come out green, which some people may expect.
5. **Drag-and-drop works by keyboard** (NFR-03). The pipeline uses dnd-kit with its keyboard sensor, and each card's menu also has "Move to stage".
6. **Fonts are bundled.** Loading Google Fonts from the web would need an internet connection, so the fonts come from local `@fontsource` packages.
7. **An activity belongs to a contact, a deal or both.** It has an optional contact and an optional deal, and needs at least one. An activity logged on a deal also links to the deal's main contact (if it has one and it's active), so it shows on both timelines.
8. **Close date on Won and Lost.** Moving a deal to Won or Lost sets its close date to today. Moving it back to an open stage keeps that date, which can be edited.
9. **The won-deal rule only goes one way.** Winning a deal makes its main contact a customer. Moving the deal out of Won leaves the contact a customer.
10. **Stage-change entries are made by the app.** They are activities of type `stage_change`. They show on timelines and in recent activity, can't be edited, and can be made inactive like any other activity.
11. **Sample dates are relative.** For the 6-month charts and the overdue lists to look right on any day, sample dates are relative to the day the seed runs, not fixed calendar dates.
12. **The mode is remembered by the browser, not the database.** It's a display preference, not business data. Keeping it in the browser's local storage needs no backend change, and lets the page start in the right mode before it draws, so light mode never flashes. Another browser starts in light mode.
13. **Dark panels are near-black, not pure black.** The brand asks for black panels on a `#04232E` page. A near-black shade tinted toward Midnight is softer on the eyes and leaves room for slightly lighter `soft`, `hover` and tinted shades that still show against it.
14. **The device's dark mode setting is ignored.** Light mode is the default until the person picks dark with the toggle.

## Requirements

Each requirement has an ID (for example `RULE-03`) so tests, plans and status notes can point at it. IDs are stable: a new requirement takes the next number in its group, and a removed one leaves a gap rather than renumbering the rest.

| Prefix | Group |
|---|---|
| REC | Records |
| RULE | Rules |
| APP | App shell and navigation |
| DASH | Dashboard |
| ORG | Organizations screen |
| CON | Contacts screen |
| DEAL | Deals screen |
| PIPE | Pipeline screen |
| SRCH | Global search |
| TBL | Every table |
| TL | Timelines |
| FORM | Forms |
| SEED | Sample data |
| NFR | Non-functional |
| FEEL | Feel |
| TYPE | Typography |
| COL | Colors |
| SURF | Surfaces and shapes |
| LAY | Layout |
| LIB | Components and libraries |
| STATE | States |

### Records

- **REC-01** Every record has `id`, `is_active` (default true), `created_at` and `updated_at`. Nothing is ever deleted.

**REC-02 Organization**

| Field | Type | Required |
|---|---|---|
| name | text | yes |
| website | URL text | no |
| industry | text | no |
| notes | long text | no |

**REC-03 Contact**

| Field | Type | Required |
|---|---|---|
| name | text | yes |
| email | email text | no |
| phone | text | no |
| job_title | text | no |
| organization_id | organization | no |
| status | lead, qualified, customer | yes (default lead) |
| deactivated_with_org_id | organization | set by the app |

**REC-04 Deal**

| Field | Type | Required |
|---|---|---|
| name | text | yes |
| organization_id | organization | yes |
| contact_id | contact (main contact) | no |
| stage | New, Qualified, Proposal, Negotiation, Won, Lost | yes (default New) |
| value | whole US dollars, 0 or more | yes |
| probability | whole percent, 0 to 100 | yes (default from stage) |
| close_date | date | no |
| position | number, order within its column | set by the app |
| deactivated_with_org_id | organization | set by the app |

- **REC-05** When adding or editing a deal, the main-contact picker lists the chosen organization's contacts first.

**REC-06 Activity**

| Field | Type | Required |
|---|---|---|
| type | note, call, email (stage_change is set only by the app) | yes |
| contact_id | contact | at least one of contact or deal |
| deal_id | deal | at least one of contact or deal |
| description | long text | yes |
| occurred_at | date and time | yes (default now) |
| follow_up_date | date | no |
| follow_up_done | yes/no | no (default no) |

### Rules

- **RULE-01** **Stage probabilities:** New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. A new deal takes its stage's probability. When the stage changes, probability resets to the new stage's value. Editing probability by hand is allowed and lasts until the next stage change.
- **RULE-02** **Stage change:** writes a `stage_change` activity on the deal (and its main contact) reading "Moved from Proposal to Negotiation".
- **RULE-03** **Won:** the main contact's status becomes customer. Close date becomes today.
- **RULE-04** **Lost:** close date becomes today.
- **RULE-05** **Open deal:** any active deal not in Won or Lost.
- **RULE-06** **Late deal:** an open deal whose close date is before today.
- **RULE-07** **Expected revenue:** value times probability, per deal, summed.
- **RULE-08** **Follow-up:** an active activity with a follow-up date that isn't done. Overdue if the date is before today, upcoming otherwise.
- **RULE-09** **Pipeline order:** each deal has a position within its stage. Dropping a card sets its position between its new neighbors. A new deal goes to the top of its column.
- **Deactivating:**
  - **RULE-10** Asks first, and the confirmation says what else will happen ("This will also make 4 contacts and 3 deals inactive.").
  - **RULE-11** An organization: it, its active contacts and its open deals become inactive, and those contacts and deals get `deactivated_with_org_id`. Its Won and Lost deals stay active.
  - **RULE-12** A contact, deal or activity: only that record.
  - **RULE-13** Activities of an inactive contact or deal stay as they are but don't show anywhere, because their parent is hidden.
- **RULE-14** **Reactivating:** the record becomes active again with every field and link as it was. Reactivating an organization also reactivates the records carrying its `deactivated_with_org_id`, and clears that field.
- **RULE-15** **Inactive records are left out of:** default table views, pickers for new links, the pipeline board, every dashboard figure, timelines, recent activity and follow-ups.

### Screens

- **APP-01** The app has a top bar with the product name, the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), a global search box, a "New deal" button and the dark mode toggle.
- **APP-02** The URL reflects the screen, so refresh and the back button work (`/`, `/organizations`, `/organizations/:id`, and so on).
- **APP-03** The app has a light mode and a dark mode. Light mode is the default.
- **APP-04** The dark mode toggle is an icon button: a moon in light mode, a sun in dark mode. Its label says what it does ("Switch to dark mode", "Switch to light mode"), and it works by keyboard. Pressing it switches every part of the app at once, without a reload.
- **APP-05** The browser remembers the choice (decision 12), so it's still there after a refresh and after the app restarts. The page opens in the remembered mode with no flash of the other one.
- **APP-06** Everything follows the mode: every screen, the top bar, tables, pipeline cards, charts, dialogs, menus, the search dropdown, save confirmations and loading, empty and error states.

**Dashboard** (`/`)
- **DASH-01** Heading: today's date, with a one-line summary beside it ("2 follow-ups overdue, 3 deals running late").
- **DASH-02** Four figure tiles in one strip:
  - **DASH-03** Revenue won this month, with the change against all of last month and a sparkline of the last 6 months.
  - **DASH-04** Open pipeline value, with the number of open deals and how many are late.
  - **DASH-05** Expected revenue.
  - **DASH-06** Deals won this month, with last month's count and a sparkline of the last 6 months.
  - **DASH-07** Open pipeline and expected revenue have no sparkline, because the app doesn't keep a history of past pipeline totals. Each shows a thin bar split by stage instead.
- **DASH-08** Line chart: revenue won per month, last 6 months including this one. The current month is drawn dashed and labelled "so far", because it isn't over.
- **DASH-09** Bar chart: deals won per month, last 6 months. The current month's bar is lighter, for the same reason.
- **DASH-10** Sales funnel: one step per open stage, showing the **value that has reached that stage**, meaning the value of open deals at that stage or a later open one. So the steps always shrink from New to Negotiation. Each step shows that value, the number of deals at that stage, and between steps the share carried forward (for example "80% →").
- **DASH-11** Follow-ups: overdue first, then upcoming. Each row shows a checkbox to mark it done, what to do, who it's with (linking to the contact or deal), the due date, and a tag such as "5 days overdue" or "in 2 days".
- **DASH-12** Recent activity: the latest 10 activities, including stage changes, each linking to its record.

**Organizations** (`/organizations`)
- **ORG-01** Table with name, industry, website, number of contacts, number of open deals, open pipeline value.
- **ORG-02** Detail page: fields, contacts table, deals table, edit and deactivate.

**Contacts** (`/contacts`)
- **CON-01** Table with name, organization, job title, email, phone, status.
- **CON-02** Status filter (All, Lead, Qualified, Customer).
- **CON-03** Detail page: fields, organization link, their deals, timeline, "Log activity".

**Deals** (`/deals`)
- **DEAL-01** Table with name, organization, main contact, stage, value, probability, expected revenue, close date.
- **DEAL-02** A late deal's close date shows in Raspberry with a "Late" badge.
- **DEAL-03** Detail page: fields, links, timeline, "Log activity".

**Pipeline** (`/pipeline`)
- **PIPE-01** Six columns.
- **PIPE-02** The board header shows the open deals' total value and expected revenue.
- **PIPE-03** Each column header shows its count, total value and expected revenue (for Won and Lost, the number of deals closed this month instead), and a bar under it whose length shows the column's value against the largest column.
- **PIPE-04** Cards show name, organization, value and close date; a late card is tinted pink and its date reads "Late, Nov 28".
- **PIPE-05** An "Add deal" row at the bottom of each column adds a deal at that stage.
- **PIPE-06** Totals update the moment a card drops; the save happens behind it, and the card goes back if the save fails.

**Global search** (top bar, on every screen):
- **SRCH-01** Pressing `/` anywhere outside a text field puts the cursor in the box.
- **SRCH-02** Typing two or more characters shows a dropdown of matching organizations, contacts and deals, grouped by type, with up to 5 of each. Matches are on name, plus email for contacts and organization name for deals.
- **SRCH-03** Only active records are searched.
- **SRCH-04** Arrow keys move through the results, Enter opens one, and Esc closes the dropdown.
- **SRCH-05** When nothing matches, the dropdown says "No matches".

**Every table:**
- **TBL-01** A search box that matches any text column.
- **TBL-02** Columns sort by clicking the heading; a second click reverses the sort.
- **TBL-03** "New" button, plus Edit and Deactivate on each row.
- **TBL-04** "Show inactive" toggle.
- **TBL-05** Clicking a row opens its detail page.

**Timelines:**
- **TL-01** Newest first.
- **TL-02** Each entry shows its type icon, description, date and time, and follow-up date if any.
- **TL-03** Note, call and email entries have Edit and Deactivate.

**Forms:**
- **FORM-01** Add and edit open in a dialog, with required fields marked and errors shown next to the field.
- **FORM-02** Esc closes the dialog.
- **FORM-03** Saving shows a short confirmation ("Deal saved").

### Sample data

- **SEED-01** Seeded when the database is new, and by `npm run seed`.
- **SEED-02** Dates are relative to the day it runs.

- **SEED-03** About 15 organizations across at least 6 industries (software, manufacturing, healthcare, retail, logistics, finance, and so on), with plausible names and websites.
- **SEED-04** About 50 contacts at every status, most linked to an organization.
- **SEED-05** About 40 deals:
  - **SEED-06** Every stage has at least 3.
  - **SEED-07** Won deals are spread over the last 6 months, enough that both charts show a trend.
  - **SEED-08** Open deals have close dates over the next 3 months.
  - **SEED-09** At least 4 are late.
  - **SEED-10** Values range from $2,000 to $150,000.
- **SEED-11** About 150 activities across contacts and deals, including stage-change entries that match the deals' histories, about 5 overdue follow-ups and about 8 upcoming ones.
- **SEED-12** One inactive organization (with its contacts and open deals cascaded, and at least one won deal that stays active and in the charts), one inactive contact and one inactive deal.

### Non-functional

- **NFR-01** Runs with `npm run dev`; no internet needed after install.
- **NFR-02** Every screen loads, and every action responds, in under a second with the sample data.
- **NFR-03** Keyboard: every action can be done by keyboard, focus is always visible, dialogs trap focus and return it when closed, and pipeline cards can be moved by keyboard.
- **NFR-04** Text contrast is at least 4.5:1, or 3:1 for large text, in both light and dark mode. Every control has a label.
- **NFR-05** No errors in the browser console.

## Design

### Chosen look: mockup C, Ledger

Chosen from three mockups in `docs/mockups/` (A Calm, B Midnight sidebar, C Ledger). The screenshots `c-ledger-dashboard.png` and `c-ledger-pipeline.png` are the visual reference, and this section follows them.

Why C:
- It's the densest of the three. More of what matters fits on one screen without feeling crowded: the whole dashboard fits on a laptop with little scrolling, and pipeline cards are compact enough to show a full column.
- The figure strip with sparklines, the funnel steps with the share carried between stages, and the "days overdue" tags each answer a question at a glance.
- The serif date heading gives it some character while the rest stays businesslike.

From the C mockup, the global search box went into the product. Its "Late only" filter and pipeline search box did not.

### Feel

- **FEEL-01** Calm, confident, and focused on data, at a fairly dense, analyst-style density. Plenty of white space, numbers that are easy to scan, and color used for meaning (stage, status, alert) rather than decoration. Light mode by default, with a dark mode that keeps the same layout, density and color meanings. Laid out for screens 1280px wide and up, and still usable down to 1024px.

### Typography

- **TYPE-01** Fonts are bundled with `@fontsource`.
- **TYPE-02** Fonts and sizes follow this table:

| Use | Font | Size / weight |
|---|---|---|
| Dashboard date heading | Instrument Serif | 34px italic |
| Page title | Instrument Sans | 28px / 600 |
| Panel heading | Instrument Sans | 15px / 600 |
| Body, table cells, labels | Instrument Sans | 13.5px / 400, labels 500 |
| Small print, captions | Instrument Sans | 12px / 500 |
| Money, percentages, dates, counts | JetBrains Mono | inherits size, tabular |
| Dashboard figure tiles | JetBrains Mono | 26px / 600 |
| Empty-state line or the tagline under the logo | Instrument Serif | 18px italic |

- **TYPE-03** Money always shows its currency: `$12,500` in tables and cards, and `$1.2M` / `$85K` on chart axes and figure tiles, with the full amount in the tooltip.

### Colors

- **COL-01** Color tokens. Each token has a light and a dark value, and nothing else in the app sets a color. Light mode uses only the light values, so it looks the same as it did before dark mode. Dark values follow the brand: a `#04232E` page, near-black panels (decision 13) and Sea Mist text, with Sea Green, Marigold, Cerulean and Raspberry lightened when used as text.

| Token | Light | Dark | Use |
|---|---|---|---|
| `page` | `#F0F4F5` | `#04232E` | page background |
| `panel` | `#FFFFFF` | `#071A21` | panels, cards, tables, dialogs, menus, the search box |
| `soft` | `#F5F8F9` | `#0D252E` | figure tiles inside the strip, pipeline cards, alternate table rows |
| `hover` | `#EAF0F2` | `#123039` | row and menu hover, skeleton blocks |
| `grid` | `#EDF1F2` | `#1A333C` | chart gridlines, faint outlines of inputs and chips |
| `control` | `#B9C7CC` | `#56737E` | toggle tracks and checkbox outlines |
| `ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | text, selected nav tab fill, Won stage |
| `ink-muted` | `#4F6A75` | `#93A9B1` | secondary text, inactive rows (at least 4.5:1 on `panel`, `page`, `soft`, `hover` and `late-tint` in its mode; the first light choice, `#5B7681`, fell under 4.5:1 on the tinted backgrounds) |
| `on-strong` | `#FFFFFF` | `#071A21` | text on `ink` and `alert-text` fills: the selected nav tab, overdue and "Late" tags, checked checkboxes |
| `on-bright` | `#073B4C` | same | text on Sea Green, Marigold, Coral and Lost fills: primary buttons, stage colors |
| `on-deep` | `#FFFFFF` | same | text on Cerulean and Raspberry fills, at 18px bold and up (decision 3) |
| `tooltip` | `#073B4C` | `#071A21` | chart and figure tooltips (on `panel` in dark mode, COL-07) |
| `on-tooltip` | `#FFFFFF` | `#CDD8DB` | tooltip text |
| `primary` | `#06D6A0` Sea Green, Midnight text | same | primary buttons, New stage |
| `primary-hover` | `#05C793` | same | primary button hover |
| `primary-text` | `#037A5B` (5.3:1 on white) | `#3DDBB0` (10.1:1 on `panel`) | Sea Green as text |
| `primary-tint` | `#E3F9F2` | `#0E3A33` | Customer pill, note icons |
| `secondary` | `#FFC145` Marigold, Midnight text | same | Qualified stage, upcoming follow-ups |
| `secondary-text` | `#8A5A00` (5.9:1 on white) | `#FFD27A` (12.5:1 on `panel`) | Marigold as text |
| `secondary-tint` | `#FFF3D6` | `#3A2E10` | Qualified pill, upcoming tags |
| `tertiary` | `#F78C6B` Coral, Midnight text | same | Proposal stage |
| `tertiary-tint` | `#FEEBE5` | `#3D2219` | Coral tints |
| `info` | `#118AB2` Cerulean | same | Negotiation stage, links in large text, info badges (white text at 18px bold and up) |
| `info-text` | `#0E7A9E` (4.9:1 on white) | `#5CB8DA` (7.9:1 on `panel`) | links and info text |
| `info-strong` | `#0A6584` | `#7CC8E4` | Lead pill text |
| `info-tint` | `#E5F2F7` | `#0E2E3D` | Lead pill |
| `alert` | `#EF476F` Raspberry | same | late deals, overdue follow-ups (white text at 18px bold and up) |
| `alert-text` | `#B8213F` (6.3:1 on white) | `#FF7E9B` (7.4:1 on `panel`) | alert text and small alert badges |
| `alert-tint` | `#FDECF0` | `#3A1724` | error panels and warnings in dialogs |
| `late-tint` | `#FDECF0` | `#3A1724` | background of late pipeline cards |
| `lost` | `#9AAAB0` | same | Lost stage |

- **COL-02** Contact status: Lead uses Cerulean, Qualified uses Marigold, and Customer uses Sea Green, each as a tinted pill (`info-tint`, `secondary-tint`, `primary-tint`) with text in that color (`info-strong`, `secondary-text`, `primary-text`).

- **COL-03** Chart series follow the brand order: Sea Green, Marigold, Coral, Cerulean, Raspberry.
- **COL-04** The revenue line is Sea Green, with a light solid fill under it (no gradient). The deals-won bars are Cerulean. Sparklines use their tile's color: Sea Green for revenue, `ink` for deals won (Midnight in light mode, Sea Mist in dark).
- **COL-05** Brand fills (`primary`, `secondary`, `tertiary`, `info`, `alert`, `lost`) are the same in both modes. Text on Sea Green, Marigold and Coral fills stays Midnight `#073B4C` in both modes, and white text on Cerulean and Raspberry follows decision 3 in both.
- **COL-06** Shadows, focus ring and the dialog scrim are tokens too. In dark mode, shadows and the scrim use black instead of Midnight, so they still show against the dark page, and the focus ring stays Cerulean.
- **COL-07** In dark mode, charts keep their series colors. Axis labels use `ink-muted`, gridlines use `grid`, the fill under the revenue line is a faint solid Sea Green, and tooltips sit on `panel` with `ink` text. The current month's dashed line and lighter bar stay distinguishable from past months.

### Surfaces and shapes

- **SURF-01** Panels and cards: `panel` (white in light mode), 12px rounded corners, no outline, a very soft shadow (`0 1px 2px rgba(7,59,76,0.06)` in light mode). No borders on just one edge anywhere, and no rule across the top of the page.
- **SURF-02** Table rows are separated by alternate `soft` row backgrounds with rounded ends, and a light hover, never by lines.
- **SURF-03** Buttons are 10px rounded. Primary is Sea Green with Midnight text in both modes; secondary is `panel` with an `ink` label; Deactivate is `alert-text` inside a dialog.
- **SURF-04** Status pills are fully rounded with 12px text. Due-date tags are 6px rounded: overdue (and the "Late" badge) is filled with `alert-text` with `on-strong` bold text, because white on solid Raspberry fails contrast at this size (decision 3); upcoming is `secondary-tint` with `secondary-text`.
- **SURF-05** Gradients are not used.

### Layout

- **LAY-01** **Top bar:** sits straight on the page background, with no panel behind it. From left to right:
  - The wordmark "Accountable." in `ink`, with the full stop in `primary-text`.
  - The five sections as tabs inside one `panel` rounded panel. The selected tab fills `ink` with `on-strong` text.
  - The global search box (`panel`, 280px, with a `/` key hint), pushed to the right.
  - The "New deal" button.
  - The dark mode toggle (APP-04), a secondary-style icon button.
- **LAY-02** **Content:** max width 1440px, 32px side padding, 18px gap between panels.
- **LAY-03** **Dashboard:**
  - Row 1: the date heading on the left, the one-line summary on the right.
  - Row 2: one `panel` holding the four figure tiles as `soft` blocks side by side.
  - Row 3: revenue line chart, deals-won bar chart and sales funnel, three across (about 1.4 : 1 : 1).
  - Row 4: follow-ups (about 1.3) beside recent activity (1), both as striped lists.
- **LAY-04** **List pages:** title on the left with the "New" button on the right. Below that, a panel holding the search box, filters, "Show inactive" toggle and the table.
- **LAY-05** **Detail pages:** a header panel with name, key facts and actions. Below that, two columns: details and linked records on the left (1/3), timeline on the right (2/3).
- **LAY-06** **Pipeline:** the open totals sit top right above the board. Six equal `panel` columns scroll sideways below 1280px. Each column header has a small square in its stage color, the stage name, a count chip, value and expected figures, and the colored value bar. Cards are `soft` blocks with name and value on the first line, organization and date on the second. A card being dragged lifts with a shadow and a slight tilt.

### Components and libraries

- **LIB-01** React Router for screens, and TanStack Query for fetching data and refreshing it after changes.
- **LIB-02** TanStack Table for sorting and searching tables.
- **LIB-03** Recharts for the line chart, bar chart and sparklines. The funnel steps are plain divs, so they stay sharp and easy to style.
- **LIB-04** dnd-kit (core and sortable) for the pipeline, with its keyboard sensor.
- **LIB-05** Radix UI primitives for dialogs, menus, toggles and checkboxes, so focus handling and keyboard access come built in.
- **LIB-06** Sonner for the short save confirmations.
- **LIB-07** lucide-react icons: note, call and email types, nav items and row actions.

### States

- **STATE-01** **Loading:** `hover`-colored skeleton blocks shaped like the content, never a spinner on its own.
- **STATE-02** **Empty:** a short line in Instrument Serif and a button to add the first record ("No deals at this stage yet").
- **STATE-03** **Error:** a plain message in an `alert-tint` panel with a "Try again" button.
- **STATE-04** **Inactive rows:** shown only with the toggle on. They have `ink-muted` text, an "Inactive" pill and a Reactivate action instead of Deactivate.
