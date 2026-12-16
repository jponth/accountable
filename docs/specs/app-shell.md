# Spec: App shell

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

12\. **The theme is remembered by the browser, not the database.** It's a display preference, not business data. Keeping it in the browser's local storage needs no backend change, and lets the page start in the right mode before it draws, so the wrong mode never flashes. It belongs to the browser, not the person: someone else signing in on the same browser gets the same theme, and another browser starts on System.

14\. **System is the default.** The theme is Light, Dark or System, and a browser with no choice saved starts on System, which follows the device's light or dark setting and changes with it while the app is open. A browser that saved Light or Dark before this change keeps it.

## Requirements

- **APP-01** The app has a top bar with the product name, the six sections (Dashboard, Organizations, Contacts, Deals, Deliveries, Pipeline), a global search box, a "New deal" button and the user menu.
- **APP-02** The URL reflects the screen, so refresh and the back button work (`/`, `/organizations`, `/organizations/:id`, and so on).
- **APP-03** The app has a light mode and a dark mode, and a theme choice of Light, Dark or System (decision 14). System, the default, uses the device's setting.
- **APP-04** The theme is chosen in the user menu (APP-07). Choosing one switches every part of the app at once, without a reload. On System, changing the device's setting switches the app too, without a reload.
- **APP-05** The browser remembers the choice (decision 12), so it's still there after a refresh, after the app restarts and after signing out. The page opens in the right mode, including on System, with no flash of the other one.
- **APP-06** Everything follows the mode: every screen, the sign-in screen, the top bar, the user menu, tables, pipeline cards, charts, dialogs, menus, the search dropdown, save confirmations and loading, empty and error states.
- **APP-07** The user menu is a round button showing the signed-in person's initials, labelled "Account menu for Jo Smith". It opens a menu with, in order: the person's name and email (not clickable), a "Theme" group of three choices (Light with a sun icon, Dark with a moon icon, System with a monitor icon) with a check beside the current one, and "Sign out" (AUTH-07).
- **APP-08** Initials come from the person's name (decision 16): the first letters of the first and last words of a display name ("Jo Smith" is JS, "Cher" is C), or the first letter of the part before the @ of an email ("sam@example.com" is S). Initials are uppercase.
- **APP-09** The menu works by keyboard: Enter or Space opens it, arrow keys move through it, Enter picks, Esc closes it and returns focus to the button.
