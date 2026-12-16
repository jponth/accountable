# Spec: Records and deactivating

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

1\. **Deactivating an organization keeps its revenue history.** The cascade reaches only its open deals. Its Won and Lost deals stay active and keep counting in the dashboard's monthly charts, and their organization shows as inactive wherever they appear. A won deal made inactive on its own still drops out of the figures, which is how you'd remove one entered by mistake.

2\. **Reactivating an organization knows which records went inactive with it.** Each contact and deal stores `deactivated_with_org_id`, set during the cascade and cleared when the record is reactivated, so a contact deactivated on its own stays inactive.

## Records

- **REC-01** Every organization, contact, deal, activity and delivery update (REC-09) has `id`, `is_active` (default true), `created_at`, `updated_at`, `created_by` and `updated_by`. The last two point at users (REC-07): who added it and who last changed it. Nothing is ever deleted. Deliveries (REC-08) and delivery stages (REC-10) keep a subset of these fields, listed with each.

## Rules

- **Deactivating:**
  - **RULE-10** Asks first, and the confirmation says what else will happen ("This will also make 4 contacts and 3 deals inactive.").
  - **RULE-11** An organization: it, its active contacts and its open deals become inactive, and those contacts and deals get `deactivated_with_org_id`. Its Won and Lost deals stay active.
  - **RULE-12** A contact, deal, activity or delivery update: only that record. A deal's delivery and its updates follow the deal (decision 23).
  - **RULE-13** Activities of an inactive contact or deal stay as they are but don't show anywhere, because their parent is hidden.
- **RULE-14** **Reactivating:** the record becomes active again with every field and link as it was. Reactivating an organization also reactivates the records carrying its `deactivated_with_org_id`, and clears that field.
- **RULE-15** **Inactive records are left out of:** default table views, pickers for new links, the pipeline board, the Deliveries table (DLV-06), every dashboard figure, timelines, recent activity and follow-ups.
- **RULE-16** **Who:** adding a record sets `created_by` and `updated_by` to the signed-in user; any later change sets `updated_by`. That includes changes the app makes as a result: a stage-change entry (RULE-02) is added by the person who moved the deal, a contact made a customer by a won deal (RULE-03) is changed by the person who won it, and records deactivated or reactivated with their organization (RULE-11, RULE-14) are changed by the person who did it. Deliveries follow RULE-25.
