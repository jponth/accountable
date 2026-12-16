# Spec: Tables and forms

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Requirements

**Every table** (the Deliveries table differs where DLV-05 and DLV-06 say):
- **TBL-01** A search box that matches any text column.
- **TBL-02** Columns sort by clicking the heading; a second click reverses the sort.
- **TBL-03** "New" button, plus Edit and Deactivate on each row.
- **TBL-04** "Show inactive" toggle.
- **TBL-05** Clicking a row opens its detail page.

**Forms:**
- **FORM-01** Add and edit open in a dialog, with required fields marked and errors shown next to the field.
- **FORM-02** Esc closes the dialog.
- **FORM-03** Saving shows a short confirmation ("Deal saved").
