# Spec: Records and deactivating

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

1\. **Deactivating an organization keeps its revenue history.** The cascade reaches only its open deals. Its Won and Lost deals stay active and keep counting in the dashboard's monthly charts, and their organization shows as inactive wherever they appear. A won deal made inactive on its own still drops out of the figures, which is how you'd remove one entered by mistake.

2\. **Reactivating an organization knows which records went inactive with it.** Each contact and deal stores `deactivated_with_org_id`, set during the cascade and cleared when the record is reactivated, so a contact deactivated on its own stays inactive.

## Records

- **REC-01** Every record has `id`, `is_active` (default true), `created_at` and `updated_at`. Nothing is ever deleted.

## Rules

- **Deactivating:**
  - **RULE-10** Asks first, and the confirmation says what else will happen ("This will also make 4 contacts and 3 deals inactive.").
  - **RULE-11** An organization: it, its active contacts and its open deals become inactive, and those contacts and deals get `deactivated_with_org_id`. Its Won and Lost deals stay active.
  - **RULE-12** A contact, deal or activity: only that record.
  - **RULE-13** Activities of an inactive contact or deal stay as they are but don't show anywhere, because their parent is hidden.
- **RULE-14** **Reactivating:** the record becomes active again with every field and link as it was. Reactivating an organization also reactivates the records carrying its `deactivated_with_org_id`, and clears that field.
- **RULE-15** **Inactive records are left out of:** default table views, pickers for new links, the pipeline board, every dashboard figure, timelines, recent activity and follow-ups.
