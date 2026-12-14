# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice in this browser (local storage), applied before the page draws so light mode never flashes. Another browser starts in light mode.
- The toggle is a sun/moon icon button with an accessible label, at the right end of the top bar after "New deal".
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Dark mode follows the brand: a `#04232E` page with Sea Mist `#CDD8DB` text. Panels and cards are a near-black, Midnight-tinted shade rather than pure black, chosen in the plan along with the dark shades for `soft` and `late-tint`.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
