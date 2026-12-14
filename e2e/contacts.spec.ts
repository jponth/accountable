import { expect, makeOrg, row, test, unique } from "./fixtures";

test("status filter shows only that status, and survives a refresh", async ({ page, api }) => {
  // CON-02
  await page.goto("/contacts");
  const table = page.getByRole("table", { name: "contacts" });
  const filter = page.getByRole("radiogroup", { name: "Filter by status" });
  for (const [label, status] of [
    ["Lead", "lead"],
    ["Qualified", "qualified"],
    ["Customer", "customer"],
  ]) {
    await filter.getByRole("radio", { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`status=${status}`));
    const expected = (await api.get(`/contacts?status=${status}`)).length;
    await expect(table.getByRole("row")).toHaveCount(expected + 1);
    const statuses = await table.getByRole("row").locator("td:nth-child(6)").allTextContents();
    expect(new Set(statuses)).toEqual(new Set([label]));
  }
  await page.reload();
  await expect(filter.getByRole("radio", { name: "Customer" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  const customers = (await api.get("/contacts?status=customer")).length;
  await expect(table.getByRole("row")).toHaveCount(customers + 1);
  await filter.getByRole("radio", { name: "All" }).click();
  await expect(page).toHaveURL(/\/contacts$/);
});

test("add a lead, edit it, deactivate and reactivate it", async ({ page }) => {
  // CON-01, TBL-03, RULE-12, RULE-14
  const name = unique("Lead Person");
  await page.goto("/contacts");
  await page.getByRole("button", { name: "New contact" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Email").fill("not-an-email");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Enter a valid email address")).toBeVisible();
  await dialog.getByLabel("Email").fill("lead.person@example.com");
  await dialog.getByLabel("Organization").selectOption({ label: "Cobalt Freight" });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await expect(page.getByText("Lead", { exact: true }).first()).toBeVisible();

  await page.goto("/contacts");
  const r = row(page, name);
  await expect(r).toContainText("Cobalt Freight");
  await expect(r).toContainText("lead.person@example.com");
  await r.getByRole("button", { name: `Edit ${name}` }).click();
  await page.getByRole("dialog").getByLabel("Status").selectOption("qualified");
  await page.getByRole("dialog").getByLabel("Job title").fill("Buyer");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(r).toContainText("Qualified");
  await expect(r).toContainText("Buyer");

  await r.getByRole("button", { name: `Deactivate ${name}` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Deactivate" }).click();
  await expect(r).toHaveCount(0);
  await page.getByRole("switch", { name: "Show inactive" }).click();
  await r.getByRole("button", { name: `Reactivate ${name}` }).click();
  await page.getByRole("switch", { name: "Show inactive" }).click();
  await expect(r).toContainText("Buyer");
  await expect(r).toContainText("Cobalt Freight");
});

test("detail page shows the organization link and the contact's deals", async ({ page, api }) => {
  // CON-03, TBL-05
  const org = await makeOrg(api);
  const contact = await api.post("/contacts", {
    name: unique("Detail Person"),
    organization_id: org.id,
  });
  const deal = await api.post("/deals", {
    name: unique("Detail Deal"),
    organization_id: org.id,
    contact_id: contact.id,
    value: 2500,
  });
  await page.goto("/contacts");
  await row(page, contact.name).locator("td").nth(2).click();
  await expect(page).toHaveURL(new RegExp(`/contacts/${contact.id}$`));
  await page.getByRole("link", { name: deal.name }).click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  await page.goBack();
  await page.getByRole("link", { name: org.name }).click();
  await expect(page.getByRole("heading", { name: org.name, level: 1 })).toBeVisible();
});
