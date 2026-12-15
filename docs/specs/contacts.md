# Spec: Contacts

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Record

**REC-03 Contact**

| Field | Type | Required |
|---|---|---|
| name | text | yes |
| email | email text | no |
| phone | text | no |
| job_title | text | no |
| organization_id | organization | no |
| status | lead, qualified, customer | yes (default lead) |
| deactivated_with_org_id | organization | set by the app |

## Screen

**Contacts** (`/contacts`)
- **CON-01** Table with name, organization, job title, email, phone, status.
- **CON-02** Status filter (All, Lead, Qualified, Customer).
- **CON-03** Detail page: fields, organization link, their deals, timeline, "Log activity".
