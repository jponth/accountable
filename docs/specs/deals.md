# Spec: Deals

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

8\. **Close date on Won and Lost.** Moving a deal to Won or Lost sets its close date to today. Moving it back to an open stage keeps that date, which can be edited.

9\. **The won-deal rule only goes one way.** Winning a deal makes its main contact a customer. Moving the deal out of Won leaves the contact a customer.

## Record

**REC-04 Deal**

| Field | Type | Required |
|---|---|---|
| name | text | yes |
| organization_id | organization | yes |
| contact_id | contact (main contact) | no |
| stage | New, Qualified, Proposal, Negotiation, Won, Lost | yes (default New) |
| value | whole US dollars, 0 to 1,000,000,000 | yes |
| probability | whole percent, 0 to 100 | yes (default from stage) |
| close_date | date | no |
| position | number, order within its column | set by the app |
| deactivated_with_org_id | organization | set by the app |

- **REC-05** When adding or editing a deal, the main-contact picker lists the chosen organization's contacts first.

## Rules

- **RULE-01** **Stage probabilities:** New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. A new deal takes its stage's probability. When the stage changes, probability resets to the new stage's value. Editing probability by hand is allowed and lasts until the next stage change.
- **RULE-02** **Stage change:** writes a `stage_change` activity on the deal (and its main contact) reading "Moved from Proposal to Negotiation".
- **RULE-03** **Won:** the main contact's status becomes customer. Close date becomes today.
- **RULE-04** **Lost:** close date becomes today.
- **RULE-05** **Open deal:** any active deal not in Won or Lost.
- **RULE-06** **Late deal:** an open deal whose close date is before today.
- **RULE-07** **Expected revenue:** value times probability, per deal, summed.
- **RULE-09** **Pipeline order:** each deal has a position within its stage. Dropping a card sets its position between its new neighbors. A new deal goes to the top of its column.

## Screen

**Deals** (`/deals`)
- **DEAL-01** Table with name, organization, main contact, stage, value, probability, expected revenue, close date.
- **DEAL-02** A late deal's close date shows in Raspberry with a "Late" badge.
- **DEAL-03** Detail page: fields, links, timeline, "Log activity".
- **DEAL-04** When the deal is Won or has a delivery (RULE-17), its detail page shows a Delivery panel in the left column with the delivery status pill (COL-08), the project manager (or "No project manager yet"), the latest update's delivery stage, percentage and date, and a link, "Open delivery", to its delivery page (DLV-08). The panel has "Assign project manager" or "Change project manager" (DLV-09), and "Add update" (DLV-10) once a project manager is assigned (RULE-22), using the same dialogs as the Deliveries screen. An inactive deal's panel shows the same facts with no actions.
