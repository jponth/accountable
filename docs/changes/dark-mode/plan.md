# Plan: dark mode

Builds the change in `intent.md`, as described in `docs/spec.md`: APP-01, APP-03, APP-04, APP-05, APP-06, NFR-04, FEEL-01, COL-01, COL-02, COL-04, COL-05, COL-06, COL-07, SURF-01, SURF-03, SURF-04, LAY-01, LAY-03, LAY-06, STATE-01, STATE-03.

The approach: `tokens.css` keeps the light values on `:root` and adds a `:root[data-theme="dark"]` block with the dark ones. Switching mode sets or removes `data-theme="dark"` on `<html>`, and every color in the app follows from that. A small inline script in `index.html` sets the attribute from local storage before the page draws, so there's no flash. No new dependencies: lucide-react already has the sun and moon icons, and Sonner already has a `theme` prop.

## Files that change

**Frontend**

| File | Change |
|---|---|
| `frontend/src/styles/tokens.css` | Add the dark block with a dark value for every token (COL-01), dark shadows and scrim (COL-06) and `color-scheme: dark`, so native scrollbars, date pickers and autofill follow. Rename `--on-dark` to `--on-strong`. Add `--on-bright` (Midnight, text on the Sea Green primary button), `--primary-hover`, and `--tooltip` and `--on-tooltip` (chart and figure tooltips, COL-07), so no color is written anywhere else. Darken light `--info-text` from `#0E7A9E` to `#0C7497`, so links meet 4.5:1 on every light background (NFR-04) |
| `frontend/src/styles/global.css` | `.btn-primary:hover` uses `--primary-hover` instead of `#05c793` |
| `frontend/src/lib/stages.ts` | Remove the unused `onColor` field and its literal `#fff`: stage colors never carry text (COL-05) |
| `frontend/src/components/*.module.css`, `frontend/src/pages/**/*.module.css` | `--on-dark` becomes `--on-strong`. Anything else that reads wrong in dark mode is fixed through tokens only |
| `frontend/index.html` | Inline script that reads the stored mode and sets `data-theme` on `<html>` before the stylesheet and app load (APP-05) |
| `frontend/src/lib/theme.ts` (new) | Read, store and apply the mode. One storage key, `accountable-theme`. Anything but `"dark"`, or storage that throws, means light (APP-03) |
| `frontend/src/lib/useTheme.ts` (new) | Hook that gives the current mode and a toggle, and re-renders its users when the mode changes |
| `frontend/src/components/ThemeToggle.tsx` (new) | The icon button: a moon in light mode and a sun in dark mode, labelled "Switch to dark mode" or "Switch to light mode" (APP-04) |
| `frontend/src/components/TopBar.tsx`, `TopBar.module.css` | The toggle goes after "New deal" (APP-01, LAY-01) |
| `frontend/src/pages/Dashboard/chartTheme.ts` | The hard-coded chart colors become a `useChartColors()` hook. It reads them from the tokens, so they stay in one place, and reads them again when the mode changes (COL-04, COL-07) |
| `frontend/src/pages/Dashboard/RevenueChart.tsx`, `DealsWonChart.tsx`, `FigureStrip.tsx` | Use `useChartColors()` |
| `frontend/src/pages/Dashboard/Dashboard.module.css` | Tooltips use `--tooltip` and `--on-tooltip` (COL-07) |
| `frontend/src/App.tsx` | The Sonner `Toaster` gets `theme` from `useTheme`, and its toast style uses `--panel` and `--ink` (APP-06) |

**Tests**

| File | Change |
|---|---|
| `frontend/src/styles/tokens.test.ts` (new) | See Proof |
| `frontend/src/lib/theme.test.ts` (new) | See Proof |
| `frontend/src/components/ThemeToggle.test.tsx` (new) | See Proof |
| `frontend/src/pages/Dashboard/chartTheme.test.ts` (new) | See Proof |
| `frontend/src/App.test.tsx` | The toggle is in the top bar |
| `e2e/theme.spec.ts` (new) | See Proof |
| `e2e/a11y.spec.ts` | The axe checks also run in dark mode |

**Docs**

| File | Change |
|---|---|
| `docs/spec.md` | Add the `on-bright`, `primary-hover`, `tooltip` and `on-tooltip` rows to the COL-01 table, and the new light `info-text` |
| `docs/trace_matrix.md` | Rows for APP-03, APP-04, APP-05, APP-06, COL-05, COL-06, COL-07, and updated rows for the requirements this change touches. The header names this plan alongside the mvp plan |
| `docs/changes/dark-mode/*.png` | `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` |
| `docs/STATUS.md` | What was built |

## Order of work

Each phase ends with `npm run check:quick` passing. The last one ends with `npm run check`.

### Phase 0: light mode baseline

Before changing anything, run the app with the sample data at 1440 x 900 and screenshot the dashboard, the pipeline, a list page, a detail page and an open dialog in light mode. Keep these in the scratchpad, not in the repo. They are the reference for "light mode looks exactly as it does today".

### Phase 1: tokens

- Add the dark block to `tokens.css`, the three new tokens and the `--on-dark` to `--on-strong` rename.
- Remove the literal colors from `global.css` and `stages.ts`.
- Add the three new tokens to COL-01 in `docs/spec.md`.
- Write `tokens.test.ts`.
- Check: the Phase 0 screenshots, taken again, match the baseline. Nothing visible should change yet.

Requirements: COL-01, COL-05, COL-06, NFR-04.

### Phase 2: mode and toggle

- Write `theme.ts`, `useTheme.ts`, the inline script in `index.html` and `ThemeToggle.tsx`, and add the toggle to the top bar.
- Write `theme.test.ts`, `ThemeToggle.test.tsx`, the `App.test.tsx` addition and `e2e/theme.spec.ts`.
- From here the whole app can be switched to dark mode, though charts and toasts still look wrong.

Requirements: APP-01, APP-03, APP-04, APP-05, LAY-01.

### Phase 3: charts and toasts

- Replace the chart color constants with `useChartColors()` and update the four dashboard chart files.
- Give the `Toaster` its theme.
- Write `chartTheme.test.ts`.

Requirements: COL-04, COL-07, APP-06.

### Phase 4: every screen in dark mode

- Walk every screen in dark mode with the sample data: the dashboard, the three list pages with "Show inactive" on, the three detail pages, the pipeline with a card being dragged, global search, every dialog (add, edit, deactivate, log activity), the menus, a save confirmation and the loading, empty and error states. Fix anything that reads wrong through tokens only.
- Extend `a11y.spec.ts` so axe runs in both modes.
- Take the Phase 0 light screenshots again and compare them. Only the toggle should differ.

Requirements: APP-06, NFR-04, FEEL-01, COL-02, SURF-01, SURF-03, SURF-04, LAY-03, LAY-06, STATE-01, STATE-03.

### Phase 5: hand-over

- Save the four screenshots in `docs/changes/dark-mode/`, at 1440 x 900 with the sample data.
- Update `docs/trace_matrix.md` and `docs/STATUS.md`.
- Run `npm run check`.

## Risks

- **Light mode drifts.** A token mistake or the rename could change light mode by accident. Mitigation: `tokens.test.ts` pins every light value to the spec, and the Phase 0 screenshots are compared after Phase 1 and Phase 4. That comparison is by hand, not in CI, because pixel snapshots differ between macOS and the Linux runner.
- **Charts keep old colors.** Recharts writes colors as SVG attributes, which don't resolve CSS variables, so the charts can't simply use the tokens. `useChartColors()` reads the computed token values and reads them again on every mode change. An end-to-end check confirms the chart lines change color after toggling.
- **A flash of light mode.** This happens if the inline script runs late or uses a different key from `theme.ts`. The script goes in `<head>` before anything else, and `theme.spec.ts` proves it works with the app's JavaScript blocked, so the attribute can only have come from the script.
- **Text on brand fills breaks in dark mode.** The primary button uses `--ink` for text, which turns light in dark mode. The new `--on-bright` token keeps that text fixed, and the axe run in dark mode catches any that are missed.
- **Third-party parts don't follow the mode.** Radix dialogs and menus, Sonner toasts, the dnd-kit drag overlay and native inputs. Radix and dnd-kit are styled by our CSS, Sonner gets `theme`, and `color-scheme` covers native controls. Phase 4 checks each one by eye.
- **Local storage isn't available.** For example, if the browser blocks it. `theme.ts` catches the error and falls back to light without crashing. The toggle still works for the session.
- **jsdom doesn't apply our stylesheets.** Unit tests can't see real computed colors, so `chartTheme.test.ts` sets the token values on `<html>` itself, and the contrast checks read `tokens.css` as text.
- **The dark values may look wrong on screen.** They were chosen by calculation and haven't been seen yet. Fine-tuning is expected in Phase 4, within the contrast rule. If a value changes, the COL-01 table in the spec changes with it.

## Proof

Bracketed IDs are what each test proves. They feed `docs/trace_matrix.md`.

### Unit tests (vitest)

`frontend/src/styles/tokens.test.ts`
- Every light value matches the Light column of COL-01 in the spec. [COL-01]
- Every token on `:root` has a dark value, and the dark values match the Dark column of COL-01. [COL-01]
- Every text and background pair in COL-01 meets 4.5:1 in both modes: `ink`, `ink-muted`, `primary-text`, `secondary-text`, `info-text`, `info-strong` and `alert-text` on `page`, `panel`, `soft`, `hover`, `late-tint` and their own tints. [NFR-04]
- `on-strong` on `ink`, `alert-text` and `primary-text`, `on-tooltip` on `tooltip`, and `on-bright` on Sea Green, all in both modes. [NFR-04, COL-05, SURF-04]
- No CSS, TS or TSX file outside `tokens.css` contains a hex, `rgb()` or `rgba()` color. [COL-01]

`frontend/src/lib/theme.test.ts`
- With nothing stored, the mode is light and `<html>` has no `data-theme`. [APP-03]
- A stored `"dark"` gives dark mode, and any other stored value gives light. [APP-03, APP-05]
- Setting the mode stores it and sets or removes `data-theme`. [APP-05]
- If storage throws, the mode is light and nothing crashes. [APP-03]

`frontend/src/components/ThemeToggle.test.tsx`
- In light mode the button is labelled "Switch to dark mode". After a click it's labelled "Switch to light mode", `<html>` is dark and the choice is stored. [APP-04, APP-05]
- It works from the keyboard with Enter and with Space. [APP-04]

`frontend/src/pages/Dashboard/chartTheme.test.ts`
- `useChartColors()` returns the token values set on `<html>`, and returns the new ones after the mode changes. [COL-04, COL-07]

`frontend/src/App.test.tsx` (added test)
- The top bar holds the toggle after "New deal". [APP-01, LAY-01]

### End-to-end tests (Playwright)

`e2e/theme.spec.ts`
- A fresh browser opens in light mode, with the page background `#F0F4F5`. [APP-03]
- Clicking the toggle switches to dark mode at once, without a reload: the page background is `#04232E` and panels are `#071A21`. [APP-04, APP-06]
- After a reload the app is still dark. Toggling back to light is also still there after a reload. [APP-05]
- Dark mode stays on through all five sections and a detail page. [APP-06]
- With the app's JavaScript blocked, a page opened with dark mode stored already has `data-theme="dark"`, which proves there's no flash. [APP-05]
- The toggle can be reached with Tab and pressed with Enter. [APP-04, NFR-03]
- In dark mode, the revenue line, the chart axis labels, an open dialog and a save confirmation use the dark token colors. [APP-06, COL-07]

`e2e/a11y.spec.ts` (extended)
- Axe finds no violations on the five screens, the three detail pages and the open add dialog, in light mode and in dark mode. [NFR-04, APP-06]

### Checked by hand

- Light mode looks the same as the Phase 0 baseline, apart from the toggle. [COL-01, FEEL-01]
- The Phase 4 walk-through of every screen, dialog, menu and state in dark mode. [APP-06, FEEL-01, SURF-01, SURF-03, SURF-04, LAY-03, LAY-06, STATE-01, STATE-03, COL-02]
- The four screenshots are saved in `docs/changes/dark-mode/`.
- `npm run check` passes.
