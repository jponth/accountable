# Spec: Sample data

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Decisions

11\. **Sample dates are relative.** For the 6-month charts and the overdue lists to look right on any day, sample dates are relative to the day the seed runs, not fixed calendar dates.

## Requirements

- **SEED-01** Seeded when the database is new, on the local SQLite file or on Supabase (when its database has no records yet), and by `npm run seed`, which resets the local SQLite file only and never touches Supabase.
- **SEED-02** Dates are relative to the day it runs.

- **SEED-03** About 15 organizations across at least 6 industries (software, manufacturing, healthcare, retail, logistics, finance, and so on), with plausible names and websites.
- **SEED-04** About 50 contacts at every status, most linked to an organization.
- **SEED-05** About 40 deals:
  - **SEED-06** Every stage has at least 3.
  - **SEED-07** Won deals are spread over the last 6 months, enough that both charts show a trend.
  - **SEED-08** Open deals have close dates over the next 3 months.
  - **SEED-09** At least 4 are late.
  - **SEED-10** Values range from $2,000 to $150,000.
- **SEED-11** About 150 activities across contacts and deals, including stage-change entries that match the deals' histories, about 5 overdue follow-ups and about 8 upcoming ones.
- **SEED-12** One inactive organization (with its contacts and open deals cascaded, and at least one won deal that stays active and in the charts), one inactive contact and one inactive deal.
- **SEED-13** Every sample record and activity, stage-change entries and deliveries included, is added by the "Sample data" user (REC-07), and shows as added by "Sample data".
- **SEED-14** Deliveries for the won deals, dated after each deal's close date and never after the day the seed runs: about a third Not started, a few Started, most of the rest Work in progress with 1 to 4 updates each (spread across that range, the longest running furthest along, so the list shows low and high percentages), and 2 Completed. The updates use the five starting delivery stages and one added name, "Data migration", so the list shows it can grow.
