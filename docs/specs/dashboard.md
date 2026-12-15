# Spec: Dashboard

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

## Requirements

**Dashboard** (`/`)
- **DASH-01** Heading: today's date, with a one-line summary beside it ("2 follow-ups overdue, 3 deals running late").
- **DASH-02** Four figure tiles in one strip:
  - **DASH-03** Revenue won this month, with the change against all of last month and a sparkline of the last 6 months.
  - **DASH-04** Open pipeline value, with the number of open deals and how many are late.
  - **DASH-05** Expected revenue.
  - **DASH-06** Deals won this month, with last month's count and a sparkline of the last 6 months.
  - **DASH-07** Open pipeline and expected revenue have no sparkline, because the app doesn't keep a history of past pipeline totals. Each shows a thin bar split by stage instead.
- **DASH-08** Line chart: revenue won per month, last 6 months including this one. The current month is drawn dashed and labelled "so far", because it isn't over.
- **DASH-09** Bar chart: deals won per month, last 6 months. The current month's bar is lighter, for the same reason.
- **DASH-10** Sales funnel: one step per open stage, showing the **value that has reached that stage**, meaning the value of open deals at that stage or a later open one. So the steps always shrink from New to Negotiation. Each step shows that value, the number of deals at that stage, and between steps the share carried forward (for example "80% →").
- **DASH-11** Follow-ups: overdue first, then upcoming. Each row shows a checkbox to mark it done, what to do, who it's with (linking to the contact or deal), the due date, and a tag such as "5 days overdue" or "in 2 days".
- **DASH-12** Recent activity: the latest 10 activities, including stage changes, each linking to its record and showing who added it (AUTH-11).
