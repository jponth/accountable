import { expect, makeOrg, test, unique } from "./fixtures";

async function logActivity(
  page: import("@playwright/test").Page,
  type: string,
  description: string,
  followUp?: string,
) {
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByLabel("Type").selectOption(type);
  await dialog.getByLabel("Description").fill(description);
  if (followUp) await dialog.getByLabel("Follow-up date").fill(followUp);
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog).toHaveCount(0);
}

test("log a note, call and email on a contact and on a deal", async ({ page, api }) => {
  // REC-06, CON-03, DEAL-03, TL-01
  const org = await makeOrg(api);
  const contact = await api.post("/contacts", {
    name: unique("Timeline Person"),
    organization_id: org.id,
  });
  const deal = await api.post("/deals", {
    name: unique("Timeline Deal"),
    organization_id: org.id,
    contact_id: contact.id,
    value: 100,
  });

  await page.goto(`/contacts/${contact.id}`);
  const timeline = page.getByRole("list", { name: "Timeline" });
  for (const type of ["note", "call", "email"]) {
    const text = unique(`Contact ${type}`);
    await logActivity(page, type, text);
    await expect(timeline.getByRole("listitem").first()).toContainText(text);
  }

  await page.goto(`/deals/${deal.id}`);
  const dealNote = unique("Deal email");
  for (const type of ["note", "call", "email"]) {
    const text = type === "email" ? dealNote : unique(`Deal ${type}`);
    await logActivity(page, type, text);
    await expect(timeline.getByRole("listitem").first()).toContainText(text);
  }

  await page.goto(`/contacts/${contact.id}`);
  await expect(timeline.getByRole("listitem").first()).toContainText(dealNote);
  await expect(timeline.getByRole("listitem")).toHaveCount(6);
});

test("a follow-up shows on the dashboard until it's ticked done", async ({ page, api }) => {
  // DASH-11, RULE-08
  const contact = await api.post("/contacts", { name: unique("Followup Person") });
  const task = unique("Call back about pricing");
  await page.goto(`/contacts/${contact.id}`);
  const today = await api.get("/dashboard").then((d) => d.today);
  await logActivity(page, "call", task, today);
  await page.goto("/");
  const item = page
    .getByRole("list", { name: "Follow-ups" })
    .getByRole("listitem")
    .filter({ hasText: task });
  await expect(item).toContainText("today");
  await expect(item.getByRole("link", { name: contact.name })).toBeVisible();
  await item.getByRole("checkbox", { name: `Mark done: ${task}` }).click();
  await expect(page.getByText("Follow-up done")).toBeVisible();
  await expect(item).toHaveCount(0);
});

test("edit an activity; deactivate it and it leaves the timeline and recent activity", async ({
  page,
  api,
}) => {
  // TL-03, RULE-12, RULE-15
  const contact = await api.post("/contacts", { name: unique("Edit Person") });
  const text = unique("Original text");
  const activity = await api.post("/activities", {
    type: "note",
    contact_id: contact.id,
    description: text,
  });
  const edited = unique("Edited text");
  await page.goto(`/contacts/${contact.id}`);
  const timeline = page.getByRole("list", { name: "Timeline" });
  await timeline.getByRole("button", { name: `Edit note: ${text}` }).click();
  await page.getByRole("dialog").getByLabel("Description").fill(edited);
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(timeline).toContainText(edited);

  await page.goto("/");
  await expect(page.getByRole("list", { name: "Recent activity" })).toContainText(edited);
  await page.goto(`/contacts/${contact.id}`);
  await timeline.getByRole("button", { name: `Deactivate note: ${edited}` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Deactivate" }).click();
  await expect(page.getByText("Nothing logged yet")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("list", { name: "Recent activity" })).not.toContainText(edited);
  expect((await api.get(`/activities?contact_id=${contact.id}&include_inactive=true`))[0].id).toBe(
    activity.id,
  );
});
