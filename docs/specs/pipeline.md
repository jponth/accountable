# Spec: Pipeline

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

5\. **Drag-and-drop works by keyboard** (NFR-03). The pipeline uses dnd-kit with its keyboard sensor, and each card's menu also has "Move to stage".

## Requirements

**Pipeline** (`/pipeline`)
- **PIPE-01** Six columns.
- **PIPE-02** The board header shows the open deals' total value and expected revenue.
- **PIPE-03** Each column header shows its count, total value and expected revenue (for Won and Lost, the number of deals closed this month instead), and a bar under it whose length shows the column's value against the largest column.
- **PIPE-04** Cards show name, organization, value and close date; a late card is tinted pink and its date reads "Late, Nov 28".
- **PIPE-05** An "Add deal" row at the bottom of each column adds a deal at that stage.
- **PIPE-06** Totals update the moment a card drops; the save happens behind it, and the card goes back if the save fails.
