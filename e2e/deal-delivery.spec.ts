import { type Page } from "@playwright/test";
import { type Api, expect, makeOrg, test, unique } from "./fixtures";

async function wonDeal(api: Api) {
  const org = await makeOrg(api);
  const deal = await api.post("/deals", {
    name: unique("Delivery Deal"),
    organization_id: org.id,
    value: 4000,
    stage: "negotiation",
  });
  await api.post(`/deals/${deal.id}/move`, { stage: "won" });
  return deal;
}

function deliveryPanel(page: Page) {
  return page.getByRole("region", { name: "Delivery" });
}

async function addUpdate(page: Page, stage: string, percent: string, pickNew = false) {
  await deliveryPanel(page).getByRole("button", { name: "Add update" }).click();
  const dialog = page.getByRole("dialog", { name: "Add update" });
  const box = dialog.getByRole("combobox", { name: "Stage" });
  await box.fill(stage);
  if (pickNew) {
    // DLV-10: the whole list shows inside the dialog, Add last, not cut off at its edge
    const add = page.getByRole("option", { name: `Add '${stage}'` });
    await expect(add).toBeInViewport({ ratio: 1 });
    await add.click();
  }
  await dialog.getByLabel("Percentage completed").fill(percent);
  await dialog.getByRole("button", { name: "Save" }).click();
  return dialog;
}

// The refused update (RULE-20) is a 422 on purpose
test.use({ expectedFailures: [{ url: /\/api\/deliveries\/\d+\/updates$/, status: 422 }] });

test("a won deal's delivery, from Not started to Completed, on the deal's page", async ({
  page,
  api,
}) => {
  // DEAL-04, DLV-09, DLV-10, RULE-18, RULE-20, RULE-22, decision 24
  const deal = await wonDeal(api);
  const stage = unique("Site survey");
  await page.goto(`/deals/${deal.id}`);
  const panel = deliveryPanel(page);
  await expect(panel.getByText("Not started")).toBeVisible();
  await expect(panel.getByText("No project manager yet")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Add update" })).toHaveCount(0);

  await panel.getByRole("button", { name: "Assign project manager" }).click();
  const pmDialog = page.getByRole("dialog", { name: "Assign project manager" });
  await pmDialog.getByLabel("Project manager").fill("Raj Okafor");
  await pmDialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Project manager saved")).toBeVisible();
  await expect(panel.getByText("Started", { exact: true })).toBeVisible();
  await expect(panel.getByText("Raj Okafor")).toBeVisible();

  // DLV-10: the whole stage list shows inside the dialog, not cut off at its edge
  await panel.getByRole("button", { name: "Add update" }).click();
  await page.getByRole("dialog").getByRole("combobox", { name: "Stage" }).press("ArrowDown");
  const options = page.getByRole("listbox").getByRole("option");
  await expect(options.first()).toBeVisible();
  expect(await options.count()).toBeGreaterThanOrEqual(6);
  await expect(options.last()).toBeInViewport({ ratio: 1 });
  // The list's button stays on the Stage box, not in the middle of the open list
  const stageBox = await page.getByRole("combobox", { name: "Stage" }).boundingBox();
  const toggle = await page.getByRole("button", { name: "Show stages" }).boundingBox();
  expect(toggle!.y).toBeGreaterThanOrEqual(stageBox!.y);
  expect(toggle!.y + toggle!.height).toBeLessThanOrEqual(stageBox!.y + stageBox!.height);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await addUpdate(page, stage, "40", true);
  await expect(panel.getByText("Work in progress")).toBeVisible();
  await expect(panel.getByText(stage)).toBeVisible();
  await expect(panel.getByText("40%")).toBeVisible();

  // RULE-20: lower than the update before it, refused beside the field
  const refused = await addUpdate(page, "Build", "30");
  await expect(refused.getByText("Must be at least 40%, the update before it.")).toBeVisible();
  await refused.getByRole("button", { name: "Cancel" }).click();

  await addUpdate(page, "Handover", "100");
  await expect(panel.getByText("Completed")).toBeVisible();

  await page.reload();
  await expect(panel.getByText("Completed")).toBeVisible();
  await expect(panel.getByText("Raj Okafor")).toBeVisible();
  await expect(panel.getByText("100%")).toBeVisible();

  // The new stage name is offered on another deal (decision 24)
  const other = await wonDeal(api);
  await api.put(`/deliveries/${other.id}/project-manager`, { project_manager: "Mei Chen" });
  await page.goto(`/deals/${other.id}`);
  await deliveryPanel(page).getByRole("button", { name: "Add update" }).click();
  const box = page.getByRole("dialog", { name: "Add update" }).getByRole("combobox", {
    name: "Stage",
  });
  await box.fill(stage.toLowerCase());
  await expect(page.getByRole("option", { name: stage, exact: true })).toBeVisible();
  await expect(page.getByRole("option", { name: /^Add / })).toHaveCount(0);
});
