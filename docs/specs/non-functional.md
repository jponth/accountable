# Spec: Non-functional

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Requirements

- **NFR-01** Runs with `npm run dev`; no internet needed after install.
- **NFR-02** Every screen loads, and every action responds, in under a second with the sample data.
- **NFR-03** Keyboard: every action can be done by keyboard, focus is always visible, dialogs trap focus and return it when closed, and pipeline cards can be moved by keyboard.
- **NFR-04** Text contrast is at least 4.5:1, or 3:1 for large text, in both light and dark mode. Every control has a label.
- **NFR-05** No errors in the browser console.
