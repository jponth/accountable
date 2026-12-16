import type { Locator, Page } from "@playwright/test";
import { type Api, expect, makeOrg, moneyText, row, test, unique } from "./fixtures";

const card = (page: Page, name: string) => page.locator(`[data-deal-name="${name}"]`);
const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const columnCards = (page: Page, stage: string) => column(page, stage).locator("[data-deal-name]");

async function drag(
  page: Page,
  source: Locator,
  target: Locator,
  position: "top" | "middle" | "below" = "middle",
) {
  const from = (await source.boundingBox())!;
  const to = (await target.boundingBox())!;
  const y =
    position === "top"
      ? to.y + 4
      : position === "below"
        ? to.y + to.height + 4
        : to.y + to.height / 2;
  await page.mouse.move(from.x + 20, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 30, from.y + from.height / 2 + 10, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, y, { steps: 15 });
  await page.mouse.move(to.x + to.width / 2, y + 2, { steps: 3 });
  await page.mouse.up();
}

async function setup(api: Api, stage = "proposal", value = 10000) {
  const org = await makeOrg(api);
  const contact = await api.post("/contacts", {
    name: unique("Pipe Person"),
    organization_id: org.id,
    status: "qualified",
  });
  const deal = await api.post("/deals", {
    name: unique("Pipe Deal"),
    organization_id: org.id,
    contact_id: contact.id,
    value,
    stage,
  });
  return { org, contact, deal };
}

test("six columns including Won and Lost", async ({ page }) => {
  // PIPE-01
  await page.goto("/pipeline");
  for (const name of ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]) {
    await expect(
      page.getByRole("heading", { name: new RegExp(`^${name}`), level: 2 }),
    ).toBeVisible();
  }
});

test("drag a card to another column: totals change, the table and timeline follow", async ({
  page,
  api,
}) => {
  // PIPE-02, PIPE-03, PIPE-06, RULE-01, RULE-02
  const { deal } = await setup(api, "proposal", 20000);
  await page.goto("/pipeline");
  const boardExpected = page.getByTestId("board-expected");
  const before = await api.get("/dashboard");
  await expect(boardExpected).toHaveText(moneyText(before.expected_revenue));
  const negotiationCount = await columnCards(page, "negotiation").count();

  await drag(page, card(page, deal.name), columnCards(page, "negotiation").first(), "top");
  await expect(columnCards(page, "negotiation")).toHaveCount(negotiationCount + 1);
  await expect(column(page, "negotiation").getByRole("heading")).toContainText(
    String(negotiationCount + 1),
  );
  // 20,000 at 50% becomes 20,000 at 75%: expected revenue rises by 5,000 at once.
  await expect(boardExpected).toHaveText(moneyText(before.expected_revenue + 5000));

  await page.goto("/deals");
  const r = row(page, deal.name);
  await expect(r).toContainText("Negotiation");
  await expect(r).toContainText("75%");
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText(
    "Moved from Proposal to Negotiation",
  );
});

test("drag a card higher in its own column; after a refresh it's still there", async ({
  page,
  api,
}) => {
  // RULE-09
  const org = await makeOrg(api);
  const lower = await api.post("/deals", {
    name: unique("Order Low"),
    organization_id: org.id,
    value: 100,
    stage: "lost",
  });
  const upper = await api.post("/deals", {
    name: unique("Order High"),
    organization_id: org.id,
    value: 100,
    stage: "lost",
  });
  await page.goto("/pipeline");
  await expect(card(page, lower.name)).toBeVisible();
  const names = () =>
    columnCards(page, "lost").evaluateAll((els) =>
      els.map((e) => e.getAttribute("data-deal-name")),
    );
  expect((await names()).slice(0, 2)).toEqual([upper.name, lower.name]);
  await drag(page, card(page, lower.name), card(page, upper.name), "top");
  await expect.poll(async () => (await names()).slice(0, 2)).toEqual([lower.name, upper.name]);
  await expect
    .poll(async () => (await api.get(`/deals/${lower.id}`)).position)
    .toBeLessThan((await api.get(`/deals/${upper.id}`)).position);
  await page.reload();
  await expect.poll(async () => (await names()).slice(0, 2)).toEqual([lower.name, upper.name]);
});

test("move a card by keyboard, and by the Move to stage menu", async ({ page, api }) => {
  // NFR-03, LIB-04
  const { deal } = await setup(api, "new", 1000);
  await page.goto("/pipeline");
  const handle = page.getByRole("button", { name: new RegExp(`^Move ${deal.name}`) });
  await handle.focus();
  await expect(handle).toBeFocused();
  const live = page.locator("[aria-live]").first();
  await page.keyboard.press("Space");
  await expect(live).toContainText(`${deal.name} is over New`);
  await page.keyboard.press("ArrowRight");
  await expect(live).toContainText(`${deal.name} is over Qualified`);
  await page.keyboard.press("Space");
  await expect(card(page, deal.name)).toHaveCount(1);
  await expect(column(page, "qualified").locator(`[data-deal-name="${deal.name}"]`)).toBeVisible();
  await expect.poll(async () => (await api.get(`/deals/${deal.id}`)).stage).toBe("qualified");

  await page.getByRole("button", { name: `Actions for ${deal.name}` }).click();
  await page.getByRole("menuitem", { name: "Lost" }).click();
  await expect(column(page, "lost").locator(`[data-deal-name="${deal.name}"]`)).toBeVisible();
  await expect.poll(async () => (await api.get(`/deals/${deal.id}`)).stage).toBe("lost");
});

test("drag a deal to Won: its contact becomes a customer and revenue this month rises", async ({
  page,
  api,
}) => {
  // RULE-03, DASH-03
  const { deal, contact } = await setup(api, "negotiation", 4321);
  const before = await api.get("/dashboard");
  await page.goto("/pipeline");
  await drag(page, card(page, deal.name), column(page, "won").getByRole("heading"), "below");
  await expect(column(page, "won").locator(`[data-deal-name="${deal.name}"]`)).toBeVisible();
  await expect.poll(async () => (await api.get(`/contacts/${contact.id}`)).status).toBe("customer");
  const after = await api.get("/dashboard");
  expect(after.revenue_this_month).toBe(before.revenue_this_month + 4321);
  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByText("Customer", { exact: true }).first()).toBeVisible();
});

test('"Add deal" in a column creates a deal at that stage', async ({ page, api }) => {
  // PIPE-05
  const org = await makeOrg(api);
  const name = unique("Column Deal");
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal in Negotiation" }).click();
  const dialog = page.getByRole("dialog", { name: "New deal in Negotiation" });
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("75");
  await dialog.getByLabel("Deal name").fill(name);
  await dialog.getByLabel("Organization").selectOption({ label: org.name });
  await dialog.getByLabel("Value (USD)").fill("3000");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(columnCards(page, "negotiation").first()).toHaveAttribute("data-deal-name", name);
});

test("late cards are tinted and read Late, <date>", async ({ page, api }) => {
  // PIPE-04
  const org = await makeOrg(api);
  const deal = await api.post("/deals", {
    name: unique("Late Card"),
    organization_id: org.id,
    value: 100,
    stage: "qualified",
    close_date: "2020-11-28",
  });
  await page.goto("/pipeline");
  const c = card(page, deal.name);
  await expect(c).toContainText("Late, Nov 28");
  await expect(c).toHaveCSS("background-color", "rgb(253, 236, 240)");
});

test.describe("when the save fails", () => {
  test.use({ expectedFailures: [{ url: /\/api\/deals\/\d+\/move$/, status: 500 }] });

  test("the card goes back and an error shows", async ({ page, api }) => {
    // PIPE-06
    const { deal } = await setup(api, "proposal", 100);
    await page.route("**/api/deals/*/move", (route) =>
      route.fulfill({ status: 500, body: JSON.stringify({ detail: "Server error" }) }),
    );
    await page.goto("/pipeline");
    await drag(page, card(page, deal.name), columnCards(page, "negotiation").first(), "top");
    await expect(
      page.getByText("Couldn't move the deal, so it's back where it was."),
    ).toBeVisible();
    await expect(column(page, "proposal").locator(`[data-deal-name="${deal.name}"]`)).toBeVisible();
    expect((await api.get(`/deals/${deal.id}`)).stage).toBe("proposal");
  });
});
