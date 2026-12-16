# Spec: Activities and timelines

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

7\. **An activity belongs to a contact, a deal or both.** It has an optional contact and an optional deal, and needs at least one. An activity logged on a deal also links to the deal's main contact (if it has one and it's active), so it shows on both timelines.

10\. **Stage-change entries are made by the app.** They are activities of type `stage_change`. They show on timelines and in recent activity, can't be edited, and can be made inactive like any other activity. They show as added by the person who moved the deal (RULE-16).

## Record

**REC-06 Activity**

| Field | Type | Required |
|---|---|---|
| type | note, call, email (stage_change is set only by the app) | yes |
| contact_id | contact | at least one of contact or deal |
| deal_id | deal | at least one of contact or deal |
| description | long text | yes |
| occurred_at | date and time | yes (default now) |
| follow_up_date | date | no |
| follow_up_done | yes/no | no (default no) |

## Rules

- **RULE-08** **Follow-up:** an active activity with a follow-up date that isn't done. Overdue if the date is before today, upcoming otherwise.

## Timelines

**Timelines:**
- **TL-01** Newest first.
- **TL-02** Each entry shows its type icon, description, date and time, who added it (AUTH-11), and follow-up date if any. An overdue follow-up (RULE-08) reads "Follow up <date>, overdue" in `alert-text`, the same as on the dashboard.
- **TL-03** Note, call and email entries have Edit and Deactivate.
