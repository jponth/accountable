# Spec: App shell

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

12\. **The mode is remembered by the browser, not the database.** It's a display preference, not business data. Keeping it in the browser's local storage needs no backend change, and lets the page start in the right mode before it draws, so light mode never flashes. Another browser starts in light mode.

14\. **The device's dark mode setting is ignored.** Light mode is the default until the person picks dark with the toggle.

## Requirements

- **APP-01** The app has a top bar with the product name, the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), a global search box, a "New deal" button and the dark mode toggle.
- **APP-02** The URL reflects the screen, so refresh and the back button work (`/`, `/organizations`, `/organizations/:id`, and so on).
- **APP-03** The app has a light mode and a dark mode. Light mode is the default.
- **APP-04** The dark mode toggle is an icon button: a moon in light mode, a sun in dark mode. Its label says what it does ("Switch to dark mode", "Switch to light mode"), and it works by keyboard. Pressing it switches every part of the app at once, without a reload.
- **APP-05** The browser remembers the choice (decision 12), so it's still there after a refresh and after the app restarts. The page opens in the remembered mode with no flash of the other one.
- **APP-06** Everything follows the mode: every screen, the top bar, tables, pipeline cards, charts, dialogs, menus, the search dropdown, save confirmations and loading, empty and error states.
