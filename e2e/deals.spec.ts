import { expect, makeOrg, moneyText, row, test, unique } from "./fixtures";

test("add a deal from the top bar; it shows in the table and at the top of its column", async ({
  page,
  api,
}) => {
  // APP-01, DEAL-01, RULE-09
  const org = await makeOrg(api);
  const name = unique("Topbar Deal");
  await page.goto("/deals");
  await page.getByRole("banner").getByRole("button", { name: "New deal" }).click();
  const dialog = page.getByRole("dialog", { name: "New deal" });
  await dialog.getByLabel("Deal name").fill(name);
  await dialog.getByLabel("Organization").selectOption({ label: org.name });
  await dialog.getByLabel("Stage").selectOption("proposal");
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("50");
  await dialog.getByLabel("Value (USD)").fill("12500");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();

  await page.goto("/deals");
  const r = row(page, name);
  await expect(r).toContainText(org.name);
  await expect(r).toContainText("Proposal");
  await expect(r).toContainText("$12,500");
  await expect(r).toContainText("$6,250");

  await page.goto("/pipeline");
  const first = page.getByTestId("column-proposal").locator("[data-deal-name]").first();
  await expect(first).toHaveAttribute("data-deal-name", name);
});

test("a late deal shows the Late badge in the table", async ({ page, api }) => {
  // DEAL-02, RULE-06
  const org = await makeOrg(api);
  const deal = await api.post("/deals", {
    name: unique("Late Deal"),
    organization_id: org.id,
    value: 900,
    close_date: "2020-01-15",
  });
  await page.goto("/deals");
  const r = row(page, deal.name);
  await expect(r.getByText("Late", { exact: true })).toBeVisible();
  await expect(r.getByText("Jan 15, 2020")).toHaveCSS("color", "rgb(184, 33, 63)");
});

test("a probability set by hand shows in the table and changes expected revenue", async ({
  page,
  api,
}) => {
  // RULE-01, RULE-07
  const org = await makeOrg(api);
  const deal = await api.post("/deals", {
    name: unique("Hand Prob"),
    organization_id: org.id,
    value: 10000,
    stage: "qualified",
  });
  await page.goto("/deals");
  const r = row(page, deal.name);
  await expect(r).toContainText("25%");
  await expect(r).toContainText("$2,500");
  await r.getByRole("button", { name: `Edit ${deal.name}` }).click();
  await page.getByRole("dialog").getByLabel("Probability (%)").fill("40");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(r).toContainText("40%");
  await expect(r).toContainText(moneyText(4000));
});

test("detail page shows organization, contact and timeline", async ({ page, api }) => {
  // DEAL-03
  const org = await makeOrg(api);
  const contact = await api.post("/contacts", {
    name: unique("Deal Contact"),
    organization_id: org.id,
  });
  const deal = await api.post("/deals", {
    name: unique("Detail Deal"),
    organization_id: org.id,
    contact_id: contact.id,
    value: 5000,
  });
  await api.post(`/deals/${deal.id}/move`, { stage: "qualified" });
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("link", { name: org.name })).toBeVisible();
  await expect(page.getByRole("link", { name: contact.name }).first()).toBeVisible();
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText(
    "Moved from New to Qualified",
  );
});
