import { type Page } from "@playwright/test";
import { type Api, apiAs, expect, makeOrg, row, test, unique } from "./fixtures";

const TABLE = "deliveries";

async function wonDeal(api: Api, name = unique("Dlv Deal")) {
  const org = await makeOrg(api);
  return api.post("/deals", { name, organization_id: org.id, value: 2500, stage: "won" });
}

async function startDelivery(api: Api, dealId: number, manager: string) {
  await api.put(`/deliveries/${dealId}/project-manager`, { project_manager: manager });
}

async function search(page: Page, term: string) {
  const box = page.getByRole("searchbox", { name: "Search deliveries" });
  await box.fill(term);
}

test("the sample deliveries show all four statuses, Not started first", async ({ page }) => {
  // DLV-01, DLV-02, RULE-17, SEED-14
  await page.goto("/deliveries");
  const table = page.getByRole("table", { name: TABLE });
  for (const status of ["Not started", "Started", "Work in progress", "Completed"])
    await expect(table.getByText(status, { exact: true }).first()).toBeVisible();
  const statusOf = (n: number) => table.getByRole("row").nth(n).getByRole("cell").nth(1);
  await expect(statusOf(1)).toHaveText("Not started");
  await table.getByRole("button", { name: /Status/ }).click();
  await expect(statusOf(1)).toHaveText("Completed");
});

test("search finds a delivery by every column as shown", async ({ page, api }) => {
  // DLV-04
  const deal = await wonDeal(api);
  const manager = unique("Rajani");
  const stage = unique("Cabling");
  await startDelivery(api, deal.id, manager);
  await api.post(`/deliveries/${deal.id}/updates`, {
    stage,
    percent_complete: 37,
    reported_on: "2025-02-03",
  });
  await page.goto("/deliveries");
  // LAY-09: the bar fills to the percentage of its 64px track
  await search(page, deal.name);
  const fill = row(page, deal.name).getByTestId("progress-fill");
  await expect.poll(async () => Math.round((await fill.boundingBox())?.width ?? 0)).toBe(24);
  for (const term of [manager, "progress", stage, "37%", "Feb 3, 2025", deal.name]) {
    await search(page, term);
    await expect(row(page, deal.name), term).toBeVisible();
  }
  await search(page, "zzzz no such delivery");
  await expect(page.getByText("No matches")).toBeVisible();
});

test("assign a project manager and add an update from a row's menu", async ({ page, api }) => {
  // DLV-05, DLV-09, DLV-10, RULE-18
  const deal = await wonDeal(api);
  await page.goto("/deliveries");
  await search(page, deal.name);
  const r = row(page, deal.name);
  await expect(r).toContainText("Not started");
  await r.getByRole("button", { name: `Actions for ${deal.name}` }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Assign project manager"]);
  await page.getByRole("menuitem", { name: "Assign project manager" }).click();
  const pm = page.getByRole("dialog", { name: "Assign project manager" });
  await pm.getByLabel("Project manager").fill("Mei Chen");
  await pm.getByRole("button", { name: "Save" }).click();
  await expect(r).toContainText("Started");
  await expect(r).toContainText("Mei Chen");

  await r.getByRole("button", { name: `Actions for ${deal.name}` }).click();
  await page.getByRole("menuitem", { name: "Add update" }).click();
  const dialog = page.getByRole("dialog", { name: "Add update" });
  await dialog.getByRole("combobox", { name: "Stage" }).fill("Design");
  await dialog.getByLabel("Percentage completed").fill("30");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Update saved")).toBeVisible();
  await expect(r).toContainText("Work in progress");
  await expect(r).toContainText("Design");
  await expect(r).toContainText("30%");
});

test("a deal moved out of Won keeps its delivery, marked with its stage", async ({ page, api }) => {
  // DLV-03, RULE-23
  const deal = await wonDeal(api);
  await startDelivery(api, deal.id, "Tessa Walsh");
  await api.post(`/deals/${deal.id}/move`, { stage: "negotiation" });
  await page.goto("/deliveries");
  await search(page, deal.name);
  await expect(row(page, deal.name)).toContainText("Now in Negotiation");
  await expect(row(page, deal.name)).toContainText("Tessa Walsh");
});

test("an inactive deal's delivery is hidden, shows under Show inactive, and comes back", async ({
  page,
  api,
}) => {
  // DLV-06, RULE-17, decision 23
  const deal = await wonDeal(api);
  await startDelivery(api, deal.id, "Andre Silva");
  await api.post(`/deals/${deal.id}/deactivate`);
  await page.goto("/deliveries");
  await search(page, deal.name);
  await expect(row(page, deal.name)).toHaveCount(0);
  await page.getByRole("switch", { name: "Show inactive" }).click();
  const r = row(page, deal.name);
  await expect(r).toContainText("Inactive");
  await expect(r.getByRole("button")).toHaveCount(0);

  await api.post(`/deals/${deal.id}/reactivate`);
  await page.reload();
  await search(page, deal.name);
  await expect(row(page, deal.name)).toContainText("Andre Silva");
  await expect(row(page, deal.name)).not.toContainText("Inactive");
});

test.describe("on a delivery's page", () => {
  // An edit out of order (RULE-20) and a reactivation that no longer fits (RULE-24) are 422s
  test.use({
    expectedFailures: [{ url: /\/api\/delivery-updates\/\d+(\/reactivate)?$/, status: 422 }],
  });

  test("edit, deactivate and reactivate an update", async ({ page, api }) => {
    // DLV-08, RULE-19, RULE-24, AUTH-11
    const deal = await wonDeal(api);
    await startDelivery(api, deal.id, "Raj Okafor");
    const body = { stage: "Planning", percent_complete: 20, reported_on: "2025-03-01" };
    await api.post(`/deliveries/${deal.id}/updates`, body);
    await api.post(`/deliveries/${deal.id}/updates`, {
      ...body,
      stage: "Build",
      percent_complete: 60,
      reported_on: "2025-03-10",
    });

    await page.goto(`/deliveries/${deal.id}`);
    const updates = page.getByRole("list", { name: "Updates" });
    await expect(updates.getByRole("listitem")).toHaveCount(2);
    await expect(updates.getByRole("listitem").first()).toContainText("Build");
    await expect(updates.getByRole("listitem").first()).toContainText("Added by Alex Morgan");

    await page.getByRole("button", { name: "Edit the Planning update" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit update" });
    await dialog.getByLabel("Percentage completed").fill("70");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByText("Can't be more than 60%, the update after it.")).toBeVisible();
    await dialog.getByLabel("Percentage completed").fill("25");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(updates.getByRole("listitem").last()).toContainText("25%");

    await page.getByRole("button", { name: "Deactivate the Build update" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Deactivate" }).click();
    await expect(updates.getByRole("listitem")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 }).locator("..")).toContainText(
      "Work in progress",
    );

    // An update dated after it, lower than 60%, so Build no longer fits (RULE-24)
    await api.post(`/deliveries/${deal.id}/updates`, {
      ...body,
      stage: "Test",
      percent_complete: 40,
      reported_on: "2025-03-20",
    });
    await page.reload();
    await page.getByRole("switch", { name: "Show inactive" }).click();
    await page.getByRole("button", { name: "Reactivate the Build update" }).click();
    await expect(
      page.getByText(/Can't reactivate: 60% is more than the update after it/),
    ).toBeVisible();
    await page.getByRole("button", { name: "Edit the Test update" }).click();
    const edit = page.getByRole("dialog", { name: "Edit update" });
    await edit.getByLabel("Percentage completed").fill("80");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(edit).toHaveCount(0);
    await page.getByRole("button", { name: "Reactivate the Build update" }).click();
    await expect(page.getByText("The Build update reactivated")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Reactivate / })).toHaveCount(0);
  });
});

test("the header says who assigned the project manager and who changed it", async ({
  page,
  api,
  playwright,
}) => {
  // AUTH-10, RULE-25
  const deal = await wonDeal(api);
  await startDelivery(api, deal.id, "Raj Okafor");
  const sam = await apiAs(playwright, "sam");
  const changed = await sam.put(`/api/deliveries/${deal.id}/project-manager`, {
    data: { project_manager: "Priya Lindqvist" },
  });
  expect(changed.ok()).toBeTruthy();
  await sam.dispose();
  await page.goto(`/deliveries/${deal.id}`);
  await expect(
    page.getByText(/^Added by Alex Morgan, .+ · Changed by Sam Patel, .+$/),
  ).toBeVisible();
  await expect(page.getByText("Priya Lindqvist")).toBeVisible();
});
