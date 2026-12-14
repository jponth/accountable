import { expect, moneyShortText, moneyText, test } from "./fixtures";

test("tiles, both charts, the funnel, follow-ups and recent activity are all there", async ({
  page,
}) => {
  // DASH-02, DASH-08, DASH-09, DASH-10, DASH-11, DASH-12
  await page.goto("/");
  const strip = page.getByRole("region", { name: "Key figures" });
  for (const label of [
    "Revenue won this month",
    "Open pipeline",
    "Expected revenue",
    "Deals won this month",
  ]) {
    await expect(strip.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByTestId("revenue-chart").locator(".recharts-line")).toHaveCount(2);
  await expect(
    page.getByTestId("deals-won-chart").locator(".recharts-bar-rectangle"),
  ).not.toHaveCount(0);
  await expect(page.getByRole("list", { name: "Sales funnel" }).getByRole("listitem")).toHaveCount(
    4,
  );
  await expect(page.getByRole("list", { name: "Follow-ups" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Recent activity" })).toBeVisible();
});

test("tiles and funnel match the API, and open pipeline matches the deals list", async ({
  page,
  api,
}) => {
  // DASH-03, DASH-04, DASH-05, DASH-06, DASH-10
  await page.goto("/");
  await expect(page.getByTestId("tile-revenue")).toBeVisible();
  const d = await api.get("/dashboard");
  await expect(page.getByTestId("tile-revenue")).toHaveText(moneyShortText(d.revenue_this_month));
  await expect(page.getByTestId("tile-revenue")).toHaveAttribute(
    "aria-label",
    `${moneyShortText(d.revenue_this_month)} (${moneyText(d.revenue_this_month)})`,
  );
  await expect(page.getByTestId("tile-pipeline")).toHaveText(moneyShortText(d.open_pipeline_value));
  await expect(page.getByTestId("tile-pipeline-note")).toHaveText(
    `${d.open_deal_count} open deals, ${d.late_deal_count} late`,
  );
  await expect(page.getByTestId("tile-expected")).toHaveText(moneyShortText(d.expected_revenue));
  await expect(page.getByTestId("tile-deals-won")).toHaveText(String(d.deals_won_this_month));
  for (const step of d.funnel) {
    await expect(page.getByTestId(`funnel-value-${step.stage}`)).toHaveText(
      moneyShortText(step.reached_value),
    );
  }
  await expect(page.getByTestId("summary")).toContainText(
    `${d.summary.overdue_followups} follow-up`,
  );

  const deals = await api.get("/deals");
  const open = deals.filter((x: any) => !["won", "lost"].includes(x.stage));
  expect(open.reduce((sum: number, x: any) => sum + x.value, 0)).toBe(d.open_pipeline_value);
  expect(open.length).toBe(d.open_deal_count);
});

test('the current month is labelled "so far"', async ({ page }) => {
  // DASH-08
  await page.goto("/");
  await expect(page.getByTestId("revenue-chart").getByText("so far")).toBeVisible();
});

test("follow-up and recent-activity rows link to their records", async ({ page }) => {
  // DASH-11, DASH-12
  await page.goto("/");
  const follow = page.getByRole("list", { name: "Follow-ups" }).getByRole("link").first();
  const href = await follow.getAttribute("href");
  await follow.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await page.goBack();
  const recent = page.getByRole("list", { name: "Recent activity" }).getByRole("link").first();
  const recentHref = await recent.getAttribute("href");
  await recent.click();
  await expect(page).toHaveURL(new RegExp(`${recentHref}$`));
});
