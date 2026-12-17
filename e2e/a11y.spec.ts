import AxeBuilder from "@axe-core/playwright";
import { expect, makeOrg, test, unique } from "./fixtures";

const screens = ["/", "/organizations", "/contacts", "/deals", "/deliveries", "/pipeline"];

for (const mode of ["light", "dark"]) {
  test.describe(`${mode} mode`, () => {
    test.beforeEach(async ({ page }) => {
      if (mode === "dark") {
        await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
      }
    });

    test("axe finds no violations on the sign-in screen", async ({ browser }) => {
      // NFR-04, APP-06, LAY-07
      const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
      const page = await context.newPage();
      if (mode === "dark") {
        await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
      }
      await page.goto("/");
      await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations.map((v) => v.id)).toEqual([]);
      await context.close();
    });

    test("axe finds no violations with the user menu open", async ({ page }) => {
      // NFR-04, APP-06, LAY-08
      await page.goto("/");
      await expect(page.getByTestId("summary")).toBeVisible();
      await page.getByRole("button", { name: /^Account menu for / }).click();
      await expect(page.getByRole("menu")).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`),
      ).toEqual([]);
    });

    for (const path of screens) {
      test(`axe finds no violations on ${path}`, async ({ page }) => {
        // NFR-04, APP-06
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
        const results = await new AxeBuilder({ page }).analyze();
        expect(
          results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`),
        ).toEqual([]);
      });
    }

    test(`axe finds no violations on detail pages and in the open add dialog`, async ({
      page,
      api,
    }) => {
      // NFR-04, APP-06
      const org = await makeOrg(api);
      const contact = await api.post("/contacts", {
        name: unique("A11y Person"),
        organization_id: org.id,
      });
      const deal = await api.post("/deals", {
        name: unique("A11y Deal"),
        organization_id: org.id,
        contact_id: contact.id,
        value: 100,
      });
      await api.post("/activities", {
        type: "note",
        deal_id: deal.id,
        description: "A note",
        follow_up_date: "2030-01-01",
      });
      for (const path of [
        `/organizations/${org.id}`,
        `/contacts/${contact.id}`,
        `/deals/${deal.id}`,
      ]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const results = await new AxeBuilder({ page }).analyze();
        expect(
          results.violations.map(
            (v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`,
          ),
        ).toEqual([]);
      }
      await page.getByRole("banner").getByRole("button", { name: "New deal" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
      expect(
        results.violations.map((v) => `dialog ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`),
      ).toEqual([]);
    });

    test("axe finds no violations on a delivery, its panel and both dialogs", async ({
      page,
      api,
    }) => {
      // NFR-03, NFR-04, APP-06, DEAL-04, DLV-08, DLV-09, DLV-10
      const org = await makeOrg(api);
      const deal = await api.post("/deals", {
        name: unique("A11y Delivery"),
        organization_id: org.id,
        value: 100,
        stage: "won",
      });
      await api.put(`/deliveries/${deal.id}/project-manager`, { project_manager: "Raj Okafor" });
      await api.post(`/deliveries/${deal.id}/updates`, {
        stage: "Build",
        percent_complete: 40,
        reported_on: "2026-01-05", // a fixed past date: the server's today may differ
      });
      const check = async (label: string, scope?: string) => {
        const axe = new AxeBuilder({ page });
        const results = await (scope ? axe.include(scope) : axe).analyze();
        expect(
          results.violations.map(
            (v) => `${label} ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`,
          ),
        ).toEqual([]);
      };
      await page.goto(`/deals/${deal.id}`);
      await expect(page.getByRole("region", { name: "Delivery" })).toBeVisible();
      await check("deal page");
      await page.goto(`/deliveries/${deal.id}`);
      await expect(page.getByRole("list", { name: "Updates" })).toBeVisible();
      await check("delivery page");
      await page.getByRole("button", { name: "Change project manager" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await check("project manager dialog", '[role="dialog"]');
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Add update" }).click();
      const stage = page.getByRole("dialog").getByRole("combobox", { name: "Stage" });
      await stage.press("ArrowDown");
      await expect(page.getByRole("listbox").getByRole("option").first()).toBeVisible();
      await check("update dialog, stage list open", '[role="dialog"]');
    });
  });
}

test("a deal can be added, edited and deactivated with the keyboard alone", async ({
  page,
  api,
}) => {
  // NFR-03
  const org = await makeOrg(api);
  const name = unique("Keyboard Deal");
  await page.goto("/deals");
  const newButton = page.getByRole("main").getByRole("button", { name: "New deal" });
  await newButton.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Deal name")).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press("Tab");
  await expect(dialog.getByLabel("Organization")).toBeFocused();
  await dialog.getByLabel("Organization").selectOption({ label: org.name });
  await dialog.getByLabel("Value (USD)").focus();
  await page.keyboard.type("777");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();

  const edit = page.getByRole("button", { name: "Edit", exact: true });
  await edit.focus();
  const ring = await edit.evaluate((el) => getComputedStyle(el).boxShadow);
  expect(ring).toContain("rgba(17, 138, 178");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Control+a");
  await page.keyboard.type(`${name} edited`);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: `${name} edited`, level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Deactivate", exact: true }).focus();
  await page.keyboard.press("Enter");
  const confirm = page.getByRole("alertdialog");
  await confirm.getByRole("button", { name: "Deactivate" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Reactivate" })).toBeVisible();
});

test("dialogs trap focus and return it when closed", async ({ page }) => {
  // NFR-03
  await page.goto("/organizations");
  const opener = page.getByRole("button", { name: "New organization" });
  await opener.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();

  // Row actions return focus too.
  const first = page.getByRole("table", { name: "organizations" }).getByRole("row").nth(1);
  const edit = first.getByRole("button", { name: /^Edit / });
  await edit.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
});
