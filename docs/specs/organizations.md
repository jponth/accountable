# Spec: Organizations

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Record

**REC-02 Organization**

| Field | Type | Required |
|---|---|---|
| name | text | yes |
| website | URL text | no |
| industry | text | no |
| notes | long text | no |

## Screen

**Organizations** (`/organizations`)
- **ORG-01** Table with name, industry, website, number of contacts, number of open deals, open pipeline value.
- **ORG-02** Detail page: fields, contacts table, deals table, edit and deactivate.
