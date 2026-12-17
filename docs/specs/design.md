# Spec: Design

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

3\. **Brand fills with white text only at large sizes.** White on Cerulean (3.96:1) and white on Raspberry (3.62:1) are below the 4.5:1 that NFR-04 needs for normal text. Those fills keep white text only at 18px bold or larger. Smaller badges and text use darker shades (see Colors).

4\. **Six stages, five brand colors.** The four open stages get the brand's series order (Sea Green, Marigold, Coral, Cerulean), Won is `ink` (Midnight, or Sea Mist in dark mode) and Lost is a neutral grey. Raspberry stays free for "late" and "overdue". Won doesn't come out green, which some people may expect.

6\. **Fonts are bundled.** Loading Google Fonts from the web would need an internet connection, so the fonts come from local `@fontsource` packages.

13\. **Dark panels are near-black, not pure black.** The brand asks for black panels on a `#04232E` page. A near-black shade tinted toward Midnight is softer on the eyes and leaves room for slightly lighter `soft`, `hover` and tinted shades that still show against it.

## Chosen look: mockup C, Ledger

Chosen from three mockups in `docs/mockups/` (A Calm, B Midnight sidebar, C Ledger). The screenshots `c-ledger-dashboard.png` and `c-ledger-pipeline.png` are the visual reference, and this section follows them.

Why C:
- It's the densest of the three. More of what matters fits on one screen without feeling crowded: the whole dashboard fits on a laptop with little scrolling, and pipeline cards are compact enough to show a full column.
- The figure strip with sparklines, the funnel steps with the share carried between stages, and the "days overdue" tags each answer a question at a glance.
- The serif date heading gives it some character while the rest stays businesslike.

From the C mockup, the global search box went into the product. Its "Late only" filter and pipeline search box did not.

## Feel

- **FEEL-01** Calm, confident, and focused on data, at a fairly dense, analyst-style density. Plenty of white space, numbers that are easy to scan, and color used for meaning (stage, status, alert) rather than decoration. Light mode by default, with a dark mode that keeps the same layout, density and color meanings. Laid out for screens 1280px wide and up, and still usable down to 1024px.

## Typography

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

## Colors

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
| `on-bright` | `#073B4C` | same | text on Sea Green fills: primary buttons |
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
| `info-text` | `#0C7497` (5.3:1 on white, at least 4.5:1 on `page`, `soft`, `hover`, `late-tint` and `info-tint`) | `#5CB8DA` (7.9:1 on `panel`) | links and info text |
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
- **COL-05** Brand fills (`primary`, `secondary`, `tertiary`, `info`, `alert`, `lost`) are the same in both modes. Text on Sea Green fills (the primary button) stays Midnight `#073B4C` in both modes. Stage colors are drawn as dots, squares, bars and funnel blocks, never with text on them.
- **COL-06** Shadows, focus ring and the dialog scrim are tokens too. In dark mode, shadows and the scrim use black instead of Midnight, so they still show against the dark page, and the focus ring stays Cerulean.
- **COL-07** In dark mode, charts keep their series colors. Axis labels use `ink-muted`, gridlines use `grid`, the fill under the revenue line is a faint solid Sea Green, and tooltips sit on `panel` with `ink` text. The current month's dashed line and lighter bar stay distinguishable from past months.
- **COL-08** Delivery status (RULE-18) is a tinted pill like contact status, with no new tokens: Not started is `hover` with `ink-muted` text, Started is `info-tint` with `info-strong`, Work in progress is `secondary-tint` with `secondary-text`, and Completed is `primary-tint` with `primary-text`.

## Surfaces and shapes

- **SURF-01** Panels and cards: `panel` (white in light mode), 12px rounded corners, no outline, a very soft shadow (`0 1px 2px rgba(7,59,76,0.06)` in light mode). No borders on just one edge anywhere, and no rule across the top of the page.
- **SURF-02** Table rows are separated by alternate `soft` row backgrounds with rounded ends, and a light hover, never by lines.
- **SURF-03** Buttons are 10px rounded. Primary is Sea Green with Midnight text in both modes; secondary is `panel` with an `ink` label; Deactivate is `alert-text` inside a dialog.
- **SURF-04** Status pills are fully rounded with 12px text. Due-date tags are 6px rounded: overdue (and the "Late" badge) is filled with `alert-text` with `on-strong` bold text, because white on solid Raspberry fails contrast at this size (decision 3); upcoming is `secondary-tint` with `secondary-text`.
- **SURF-05** Gradients are not used.

## Layout

- **LAY-01** **Top bar:** sits straight on the page background, with no panel behind it. From left to right:
  - The wordmark "Accountable." in `ink`, with the full stop in `primary-text`.
  - In local mode only, a "Local mode" tag beside the wordmark (AUTH-13): 6px rounded, `secondary-tint` with `secondary-text`, 12px / 500.
  - The six sections as tabs inside one `panel` rounded panel. The selected tab fills `ink` with `on-strong` text.
  - The global search box (`panel`, 280px, narrowing to 160px when the bar runs short of room, with a `/` key hint), pushed to the right. Its results list is never narrower than 320px.
  - The "New deal" button.
  - The user menu button (APP-07): a 32px circle filled `ink` with the initials in `on-strong`, 12px / 600 Instrument Sans.
  - On narrower screens (FEEL-01), everything stays on one line: below 1380px the tabs and the gaps between the bar's items narrow; below 1260px the tab icons go and they narrow further; below 1100px the "New deal" button shows only its + icon and keeps "New deal" as its name.
- **LAY-02** **Content:** max width 1440px, 32px side padding, 18px gap between panels.
- **LAY-03** **Dashboard:**
  - Row 1: the date heading on the left, the one-line summary on the right.
  - Row 2: one `panel` holding the four figure tiles as `soft` blocks side by side.
  - Row 3: revenue line chart, deals-won bar chart and sales funnel, three across (about 1.4 : 1 : 1).
  - Row 4: follow-ups (about 1.3) beside recent activity (1), both as striped lists.
- **LAY-04** **List pages:** title on the left with the "New" button on the right. Below that, a panel holding the search box, filters, "Show inactive" toggle and the table.
- **LAY-05** **Detail pages:** a header panel with name, key facts and actions. Under the name, who added it and who last changed it (AUTH-10) in `ink-muted` small print, with the dates in JetBrains Mono. Below that, two columns: details and linked records on the left (1/3), timeline on the right (2/3).
- **LAY-06** **Pipeline:** the open totals sit top right above the board. Six equal `panel` columns scroll sideways below 1280px. Each column header has a small square in its stage color, the stage name, a count chip, value and expected figures, and the colored value bar. Cards are `soft` blocks with name and value on the first line, organization and date on the second. A card being dragged lifts with a shadow and a slight tilt.
- **LAY-09** **Deliveries:** the list page follows LAY-04. Percentage completed shows the figure in JetBrains Mono with a 64px bar beside it, 6px tall and fully rounded: a `grid` track filled in `primary` to the percentage. The detail page follows LAY-05, with the details on the left (1/3) and the updates on the right (2/3) as a striped list like the dashboard's, each row with the delivery stage, the percentage and bar, the date reported and who added it.
- **LAY-07** **Sign-in screen:** no top bar. One `panel` 360px wide, centered on the `page` background, with 32px padding. In it, from the top: the wordmark, the tagline "Sign in to your team's CRM" in Instrument Serif 18px italic, `ink-muted`, then the email and password fields, labelled, full width, and a full-width primary "Sign in" button. A wrong email or password shows in an `alert-tint` panel with `alert-text`, between the fields and the button. Below the panel, in `ink-muted` small print: "Ask your team's admin to add you."
- **LAY-08** **User menu:** opens under the button, aligned to its right edge, as a `panel` menu like the row menus, 240px wide. The name is in 13.5px / 600 `ink` with the email below it in `ink-muted` small print; then a "Theme" label in `ink-muted` small print over the three choices; then "Sign out". The groups are spaced apart, not separated by lines. Hover uses `hover`.

## Components and libraries

- **LIB-01** React Router for screens, and TanStack Query for fetching data and refreshing it after changes.
- **LIB-02** TanStack Table for sorting and searching tables.
- **LIB-03** Recharts for the line chart, bar chart and sparklines. The funnel steps are plain divs, so they stay sharp and easy to style.
- **LIB-04** dnd-kit (core and sortable) for the pipeline, with its keyboard sensor.
- **LIB-05** Radix UI primitives for dialogs, menus, toggles and checkboxes, so focus handling and keyboard access come built in.
- **LIB-06** Sonner for the short save confirmations.
- **LIB-07** lucide-react icons: note, call and email types, nav items and row actions.

## States

- **STATE-01** **Loading:** `hover`-colored skeleton blocks shaped like the content, never a spinner on its own.
- **STATE-02** **Empty:** a short line in Instrument Serif and a button to add the first record ("No deals at this stage yet").
- **STATE-03** **Error:** a plain message in an `alert-tint` panel with a "Try again" button.
- **STATE-04** **Inactive rows:** shown only with the toggle on. They have `ink-muted` text, an "Inactive" pill and a Reactivate action instead of Deactivate.
