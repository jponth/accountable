import { expect, nav, test } from "./fixtures";

test("/ opens the dashboard with sample data", async ({ page }) => {
  // SEED-01, NFR-01
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/day, /);
  await expect(page.getByTestId("tile-pipeline")).not.toHaveText("$0");
  await expect(
    page.getByRole("list", { name: "Follow-ups" }).getByRole("listitem").first(),
  ).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Recent activity" }).getByRole("listitem"),
  ).toHaveCount(10);
});

test("every section and a detail page of each kind loads with data in under a second", async ({
  page,
}) => {
  // APP-01, NFR-02
  await page.goto("/");
  await expect(page.getByTestId("summary")).toBeVisible();
  const bar = page.getByRole("banner");
  await expect(bar.getByText("Accountable")).toBeVisible();
  await expect(bar.getByRole("combobox", { name: "Search everything" })).toBeVisible();
  await expect(bar.getByRole("button", { name: "New deal" })).toBeVisible();

  async function timed(action: () => Promise<void>, ready: () => Promise<void>) {
    const start = Date.now();
    await action();
    await ready();
    return Date.now() - start;
  }

  for (const [section, table] of [
    ["Organizations", "organizations"],
    ["Contacts", "contacts"],
    ["Deals", "deals"],
  ] as const) {
    const ms = await timed(
      () => nav(page, section).click(),
      () => expect(page.getByRole("table", { name: table }).getByRole("row").nth(1)).toBeVisible(),
    );
    expect(ms, `${section} list`).toBeLessThan(1000);
    const first = page
      .getByRole("table", { name: table })
      .getByRole("row")
      .nth(1)
      .getByRole("link")
      .first();
    const detail = await timed(
      () => first.click(),
      () => expect(page.getByRole("heading", { level: 1 })).toBeVisible(),
    );
    expect(detail, `${section} detail`).toBeLessThan(1000);
  }
  const pipeline = await timed(
    () => nav(page, "Pipeline").click(),
    () => expect(page.getByTestId("board-value")).toBeVisible(),
  );
  expect(pipeline).toBeLessThan(1000);
  const dashboard = await timed(
    () => nav(page, "Dashboard").click(),
    () => expect(page.getByTestId("tile-revenue")).toBeVisible(),
  );
  expect(dashboard).toBeLessThan(1000);
});

test("refresh and the back button keep the current screen", async ({ page }) => {
  // APP-02
  await page.goto("/");
  await nav(page, "Contacts").click();
  await expect(page).toHaveURL(/\/contacts$/);
  await page
    .getByRole("table", { name: "contacts" })
    .getByRole("row")
    .nth(1)
    .getByRole("link")
    .first()
    .click();
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Contacts");
  const name = await page.getByRole("heading", { level: 1 }).textContent();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name!);
  await page.goBack();
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(page.getByRole("heading", { name: "Contacts", level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("summary")).toBeVisible();
});
