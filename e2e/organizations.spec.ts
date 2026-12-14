import { expect, makeOrg, nav, row, test, unique } from "./fixtures";

test("add an organization, find it, sort by name both ways, edit it", async ({ page }) => {
  // ORG-01, TBL-01, TBL-02, TBL-03, FORM-01
  const name = unique("Aardvark Test");
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Name is required")).toBeVisible();
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Industry").fill("Testing");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();

  await nav(page, "Organizations").click();
  const table = page.getByRole("table", { name: "organizations" });
  await page.getByRole("searchbox", { name: "Search organizations" }).fill(name.slice(0, 14));
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(row(page, name)).toBeVisible();
  await page.getByRole("searchbox", { name: "Search organizations" }).fill("");

  const firstName = () => table.getByRole("row").nth(1).getByRole("link").first().textContent();
  // Sorted by name already; click toggles to descending, then ascending again.
  await table.getByRole("button", { name: "Name" }).click();
  const descFirst = await firstName();
  await table.getByRole("button", { name: "Name" }).click();
  const ascFirst = await firstName();
  expect(ascFirst!.localeCompare(descFirst!)).toBeLessThan(0);
  expect(ascFirst).toBe(name); // "Aardvark" sorts first

  await row(page, name)
    .getByRole("button", { name: `Edit ${name}` })
    .click();
  await page.getByRole("dialog").getByLabel("Industry").fill("Logistics");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(row(page, name)).toContainText("Logistics");
});

test("deactivate an organization: the cascade, and its won deal still counts", async ({
  page,
  api,
}) => {
  // RULE-10, RULE-11, RULE-15
  const org = await makeOrg(api);
  const c1 = await api.post("/contacts", {
    name: unique("Cascade Person"),
    organization_id: org.id,
  });
  await api.post("/contacts", { name: unique("Cascade Person"), organization_id: org.id });
  const open = await api.post("/deals", {
    name: unique("Cascade Open"),
    organization_id: org.id,
    contact_id: c1.id,
    value: 7000,
    stage: "proposal",
  });
  const won = await api.post("/deals", {
    name: unique("Cascade Won"),
    organization_id: org.id,
    value: 3000,
    stage: "won",
  });
  const before = await api.get("/dashboard");

  await page.goto("/organizations");
  await row(page, org.name)
    .getByRole("button", { name: `Deactivate ${org.name}` })
    .click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("This will also make 2 contacts and 1 deal inactive.");
  await confirm.getByRole("button", { name: "Deactivate" }).click();
  await expect(row(page, org.name)).toHaveCount(0);

  await nav(page, "Contacts").click();
  await page.getByRole("searchbox", { name: "Search contacts" }).fill(c1.name);
  await expect(page.getByText("No matches")).toBeVisible();

  await nav(page, "Pipeline").click();
  await expect(page.locator(`[data-deal-name="${won.name}"]`)).toBeVisible();
  await expect(page.locator(`[data-deal-name="${open.name}"]`)).toHaveCount(0);

  const after = await api.get("/dashboard");
  expect(after.open_pipeline_value).toBe(before.open_pipeline_value - 7000);
  expect(after.revenue_this_month).toBe(before.revenue_this_month);
});

test("Show inactive reveals them greyed out; Reactivate brings everything back", async ({
  page,
  api,
}) => {
  // TBL-04, STATE-04, RULE-14
  const org = await makeOrg(api);
  const contact = await api.post("/contacts", {
    name: unique("Returning Person"),
    organization_id: org.id,
  });
  const deal = await api.post("/deals", {
    name: unique("Returning Deal"),
    organization_id: org.id,
    contact_id: contact.id,
    value: 1000,
  });
  await api.post(`/organizations/${org.id}/deactivate`);

  await page.goto("/organizations");
  await expect(row(page, org.name)).toHaveCount(0);
  await page.getByRole("switch", { name: "Show inactive" }).click();
  const inactive = row(page, org.name);
  await expect(inactive.getByText("Inactive")).toBeVisible();
  await expect(inactive.getByRole("button", { name: `Deactivate ${org.name}` })).toHaveCount(0);
  await inactive.getByRole("button", { name: `Reactivate ${org.name}` }).click();
  await expect(page.getByText(`${org.name} reactivated`)).toBeVisible();
  await expect(inactive.getByText("Inactive")).toHaveCount(0);

  await inactive.getByRole("link", { name: org.name }).click();
  await expect(page.getByRole("table", { name: `contacts at ${org.name}` })).toContainText(
    contact.name,
  );
  await expect(page.getByRole("table", { name: `deals with ${org.name}` })).toContainText(
    deal.name,
  );
  const back = await api.get(`/deals/${deal.id}`);
  expect(back.contact_id).toBe(contact.id);
  expect(back.is_active).toBe(true);
});

test("changes survive a page refresh", async ({ page }) => {
  // REC-01
  const name = unique("Persist Org");
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill(name);
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
});
