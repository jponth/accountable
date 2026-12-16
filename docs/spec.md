# Spec: Accountable

This is the description of Accountable as it stands today: what it does, how it behaves and how it looks. It is the authority on the product. This file is the summary of the whole product and the index. The detail lives in one file per area in `docs/specs/`, listed below. The stack, the API and the rest of the technical design are in `docs/TECH_STACK.md`. Each change to the product has its own folder in `docs/changes/`, and a change brings this spec and the area files it touches up to date as part of its work.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer, what needs doing next, or how the work on a won deal is going.

## Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team, shared on the web, that also tracks the delivery of won deals: a private Salesforce that does the everyday CRM essentials really well, and feels sharp, modern and professional.

It has six sections: Dashboard, Organizations, Contacts, Deals, Deliveries and Pipeline. It keeps five kinds of record: organizations, contacts, deals, activities and deliveries. A delivery has a project manager and a history of updates, each with a delivery stage, the percentage completed and the date reported, and its status follows from them. Everyone signs in and works on the same records, and each record shows who added it. Nothing is ever deleted; any record can be made inactive and reactivated later.

### Users

- A small sales team, each person signing in with their own email and password and using Accountable every day. Everyone can do everything.
- Whoever runs Accountable adds people in Supabase's dashboard; there's no sign-up in the app.
- It doubles as a course project and demo, so it has to work and look great with the sample data.
- No other systems are involved.

### Constraints

- Built with the technology in `docs/TECH_STACK.md`.
- The shared app runs on Render's free plan, with its data in Postgres on Supabase, and needs an internet connection.
- Also runs on this computer with one documented command on Mac, Linux and Windows: against Supabase when its settings are in `.env`, or in local mode, on a SQLite file with built-in test users and no internet, when they aren't. The tests always use local mode.
- Every change is kept: it's still there after a browser refresh and after the app restarts.
- One documented command resets the local SQLite file to the sample data. Nothing in the app resets the shared data on Supabase.

### Not in the product

Roles and permissions; a sign-up page; signing in with Google or a magic link; resetting or changing a password, or changing your name, in the app; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; delivery schedules, budgets or payments; changing the pipeline stages; importing or exporting data; permanently deleting records; choosing the dashboard's date range; a web address other than Render's onrender.com one; keeping the shared app awake on Render's free plan.

## Areas

| File | Area | Requirement IDs | Decisions |
|---|---|---|---|
| `docs/specs/records.md` | Fields every record has, deactivating and reactivating, who added and changed it | REC-01, RULE-10, RULE-11, RULE-12, RULE-13, RULE-14, RULE-15, RULE-16 | 1, 2 |
| `docs/specs/organizations.md` | The organization record and the Organizations screen | REC-02, ORG | |
| `docs/specs/contacts.md` | The contact record and the Contacts screen | REC-03, CON | |
| `docs/specs/deals.md` | The deal record, stage and revenue rules, the Deals screen | REC-04, REC-05, RULE-01, RULE-02, RULE-03, RULE-04, RULE-05, RULE-06, RULE-07, RULE-09, DEAL | 8, 9 |
| `docs/specs/activities.md` | The activity record, follow-ups and timelines | REC-06, RULE-08, TL | 7, 10 |
| `docs/specs/deliveries.md` | The delivery of a won deal: project manager, updates, status, the Deliveries screen | REC-08, REC-09, REC-10, RULE-17, RULE-18, RULE-19, RULE-20, RULE-21, RULE-22, RULE-23, RULE-24, RULE-25, RULE-26, DLV | 21, 22, 23, 24 |
| `docs/specs/pipeline.md` | The Pipeline board | PIPE | 5 |
| `docs/specs/dashboard.md` | The Dashboard | DASH | |
| `docs/specs/search.md` | Global search in the top bar | SRCH | 19 |
| `docs/specs/app-shell.md` | Top bar, navigation, the user menu, light, dark and system themes | APP | 12, 14 |
| `docs/specs/accounts.md` | Sign-in, signing out, users, who added and changed each record, local mode | AUTH, REC-07 | 15, 16, 17, 18 |
| `docs/specs/tables-and-forms.md` | What every table and form does | TBL, FORM | |
| `docs/specs/sample-data.md` | The sample data | SEED | 11 |
| `docs/specs/non-functional.md` | Running locally and on Render, settings, speed, keyboard, contrast, console, checks | NFR | 20 |
| `docs/specs/design.md` | The look: feel, type, colors, surfaces, layout, libraries, states | FEEL, TYPE, COL, SURF, LAY, LIB, STATE | 3, 4, 6, 13 |

A prefix on its own (such as DASH) means every ID with that prefix is in that file.

## Requirements and decisions

Each requirement has an ID (for example `RULE-03`) so tests, plans and status notes can point at it. IDs are stable: a new requirement takes the next number in its group, and a removed one leaves a gap rather than renumbering the rest.

| Prefix | Group |
|---|---|
| REC | Records |
| RULE | Rules |
| APP | App shell and navigation |
| AUTH | Sign-in and users |
| DASH | Dashboard |
| ORG | Organizations screen |
| CON | Contacts screen |
| DEAL | Deals screen |
| DLV | Deliveries screen |
| PIPE | Pipeline screen |
| SRCH | Global search |
| TBL | Every table |
| TL | Timelines |
| FORM | Forms |
| SEED | Sample data |
| NFR | Non-functional |
| FEEL | Feel |
| TYPE | Typography |
| COL | Colors |
| SURF | Surfaces and shapes |
| LAY | Layout |
| LIB | Components and libraries |
| STATE | States |

Decisions are the choices behind the requirements, kept so the reasons aren't lost. Each stands until a change replaces it. They are numbered across the whole spec and each sits in the area file it belongs to, as the table above shows. A new decision takes the next number.
