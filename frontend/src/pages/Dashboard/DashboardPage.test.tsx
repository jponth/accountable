import * as Tooltip from "@radix-ui/react-tooltip";
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Dashboard } from "../../api/types";
import { activity, dashboard } from "../../test/fixtures";
import { mockFetch, renderWithClient } from "../../test/render";
import { DashboardPage } from "./DashboardPage";

function renderPage(data: Dashboard | undefined) {
  mockFetch(data ? { "/api/dashboard": data } : {});
  renderWithClient(
    <Tooltip.Provider>
      <DashboardPage />
    </Tooltip.Provider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DashboardPage", () => {
  it("heads the page with today's date and what needs attention (DASH-01)", async () => {
    renderPage(dashboard());
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("14");
    expect(screen.getByTestId("summary")).toHaveTextContent(
      "2 follow-ups overdue, 1 deal running late",
    );
  });

  it("uses the singular and plural correctly in the summary (DASH-01)", async () => {
    renderPage(dashboard({ summary: { overdue_followups: 1, late_deals: 3 } }));
    expect(await screen.findByTestId("summary")).toHaveTextContent(
      "1 follow-up overdue, 3 deals running late",
    );
  });

  it("shows the four figures short, with the full amount in their name (DASH-02, DASH-03, DASH-04, DASH-05, DASH-06)", async () => {
    renderPage(dashboard());
    const strip = await screen.findByRole("region", { name: "Key figures" });
    const revenue = within(strip).getByTestId("tile-revenue");
    expect(revenue).toHaveTextContent("$30K");
    expect(revenue).toHaveAccessibleName("$30K ($30,000)");
    expect(strip).toHaveTextContent("+50% vs all of Feb");
    expect(within(strip).getByTestId("tile-pipeline")).toHaveAccessibleName("$250K ($250,000)");
    expect(within(strip).getByTestId("tile-pipeline-note")).toHaveTextContent(
      "12 open deals, 1 late",
    );
    expect(within(strip).getByTestId("tile-expected")).toHaveAccessibleName("$90K ($90,000)");
    expect(within(strip).getByTestId("tile-deals-won")).toHaveTextContent("3");
    expect(strip).toHaveTextContent("2 in Feb");
    expect(
      within(strip).getByRole("img", { name: /^Open pipeline by stage: New \$50,000/ }),
    ).toBeInTheDocument();
  });

  it("leaves out the change against last month when last month had no revenue (DASH-03)", async () => {
    renderPage(dashboard({ revenue_last_month: 0 }));
    const strip = await screen.findByRole("region", { name: "Key figures" });
    expect(strip).toHaveTextContent("vs all of Feb");
    expect(strip).not.toHaveTextContent("%");
  });

  it("shows a fall in revenue against last month (DASH-03)", async () => {
    renderPage(dashboard({ revenue_this_month: 15000, revenue_last_month: 20000 }));
    const strip = await screen.findByRole("region", { name: "Key figures" });
    expect(strip).toHaveTextContent("-25% vs all of Feb");
  });

  it("links an activity logged on a contact alone to just that contact (DASH-12)", async () => {
    renderPage(
      dashboard({
        recent_activity: [
          activity({ deal_id: null, deal_name: null, occurred_at: "2026-03-13T16:40:00" }),
        ],
      }),
    );
    const list = await screen.findByRole("list", { name: "Recent activity" });
    expect(
      within(list)
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Ada Lovelace"]);
    expect(within(list).getByText("Yesterday, 16:40")).toBeInTheDocument();
  });

  it("describes both charts month by month, with this month marked so far (DASH-08, DASH-09)", async () => {
    renderPage(dashboard());
    expect(await screen.findByTestId("revenue-chart")).toHaveAccessibleName(
      "Revenue won per month. Oct: $5,000, Nov: $10,000, Dec: $15,000, Jan: $20,000, Feb: $25,000, Mar so far: $30,000",
    );
    expect(screen.getByTestId("deals-won-chart")).toHaveAccessibleName(
      "Deals won per month. Oct: 0 deals, Nov: 1 deal, Dec: 2 deals, Jan: 0 deals, Feb: 1 deal, Mar so far: 2 deals",
    );
  });

  it("lists recent activity with links to its deal and contact (DASH-12)", async () => {
    renderPage(dashboard({ recent_activity: [activity({ occurred_at: "2026-03-14T08:05:00" })] }));
    const list = await screen.findByRole("list", { name: "Recent activity" });
    expect(within(list).getByText("Talked through pricing")).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "Acme platform" })).toHaveAttribute(
      "href",
      "/deals/100",
    );
    expect(within(list).getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute(
      "href",
      "/contacts/10",
    );
    expect(within(list).getByText("Today, 08:05")).toBeInTheDocument();
  });

  it("says so when nothing has been logged (DASH-12)", async () => {
    renderPage(dashboard({ recent_activity: [] }));
    expect(await screen.findByText("Nothing logged yet")).toBeInTheDocument();
  });

  it("shows skeletons while loading (STATE-01)", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    renderWithClient(
      <Tooltip.Provider>
        <DashboardPage />
      </Tooltip.Provider>,
    );
    expect(screen.getAllByRole("status", { name: "Loading" }).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("summary")).not.toBeInTheDocument();
  });

  it("shows an error panel when it can't load (STATE-03)", async () => {
    renderPage(undefined);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the dashboard.");
  });

  it("says who added each recent activity (DASH-12, AUTH-11)", async () => {
    renderPage(dashboard({ recent_activity: [activity({ created_by_name: "Sam Patel" })] }));
    const list = await screen.findByRole("list", { name: "Recent activity" });
    expect(within(list).getByText("Added by Sam Patel")).toBeInTheDocument();
  });
});
