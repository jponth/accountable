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
  // APP-01: the six sections, in order
  await expect(page.getByRole("navigation", { name: "Sections" }).getByRole("link")).toHaveText([
    "Dashboard",
    "Organizations",
    "Contacts",
    "Deals",
    "Deliveries",
    "Pipeline",
  ]);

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
    ["Deliveries", "deliveries"],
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

test("the Deliveries tab opens the Deliveries page", async ({ page }) => {
  // APP-01, APP-02
  await page.goto("/");
  await nav(page, "Deliveries").click();
  await expect(page).toHaveURL(/\/deliveries$/);
  await expect(page.getByRole("heading", { name: "Deliveries", level: 1 })).toBeVisible();
  await expect(nav(page, "Deliveries")).toHaveAttribute("aria-current", "page");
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

test("the top bar stays on one line, inside the page, down to 1024px wide", async ({ page }) => {
  // FEEL-01, LAY-01
  for (const width of [1024, 1100, 1101, 1181, 1260, 1261, 1380, 1381, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "New deal" })).toBeVisible();
    const fit = await page.locator("header").evaluate((header) => {
      const bar = header.getBoundingClientRect();
      const items = [...header.children].map((item) => item.getBoundingClientRect());
      const shown = items.filter((item) => item.width > 0);
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        pastEdge: Math.max(...shown.map((item) => item.right)) - bar.right,
        rows: new Set(shown.map((item) => Math.round(item.top + item.height / 2))).size,
      };
    });
    expect(fit, `at ${width}px`).toEqual({ overflow: 0, pastEdge: 0, rows: 1 });
  }
});
