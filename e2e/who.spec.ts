import { apiAs, as, expect, makeOrg, test, unique } from "./fixtures";

test("each record and entry shows who added it and who changed it", async ({
  page,
  api,
  browser,
  playwright,
}) => {
  // AUTH-10, AUTH-11, RULE-16, success criterion 3
  const sam = await apiAs(playwright, "sam");
  const org = await makeOrg(api);
  const deal = await api.post("/deals", {
    name: unique("Who Deal"),
    organization_id: org.id,
    value: 500,
  });
  await api.post("/activities", { type: "note", description: "Alex's note", deal_id: deal.id });
  expect((await sam.patch(`/api/deals/${deal.id}`, { data: { value: 900 } })).ok()).toBeTruthy();
  const moved = await sam.post(`/api/deals/${deal.id}/move`, { data: { stage: "qualified" } });
  expect(moved.ok()).toBeTruthy();
  await sam.dispose();

  await page.goto(`/deals/${deal.id}`);
  await expect(
    page.getByText(/^Added by Alex Morgan, .+ · Changed by Sam Patel, .+$/),
  ).toBeVisible();
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(
    timeline.getByRole("listitem").filter({ hasText: "Moved from New to Qualified" }),
  ).toContainText("Added by Sam Patel");
  await expect(timeline.getByRole("listitem").filter({ hasText: "Alex's note" })).toContainText(
    "Added by Alex Morgan",
  );

  // Sam sees the same names in a browser of their own
  const samPage = await as(browser, "sam");
  await samPage.goto("/");
  await expect(
    samPage
      .getByRole("list", { name: "Recent activity" })
      .getByRole("listitem")
      .filter({ hasText: "Moved from New to Qualified" })
      .first(),
  ).toContainText("Added by Sam Patel");
  await samPage.context().close();
});

test("sample records show as added by Sample data", async ({ page }) => {
  // SEED-13, AUTH-10
  await page.goto("/organizations/1");
  await expect(page.getByRole("heading", { name: "Northwind Analytics", level: 1 })).toBeVisible();
  await expect(page.getByText(/^Added by Sample data, /)).toBeVisible();
});
