import { expect, nav, test, unique } from "./fixtures";

test("/ focuses the search box from any screen", async ({ page }) => {
  // SRCH-01
  await page.goto("/");
  for (const section of ["Organizations", "Pipeline"]) {
    await nav(page, section).click();
    await page.locator("body").click({ position: { x: 5, y: 600 } });
    await page.keyboard.press("/");
    await expect(page.getByRole("combobox", { name: "Search everything" })).toBeFocused();
    await page.keyboard.press("Escape");
  }
});

test("finds an organization, a contact by email and a deal by its organization's name", async ({
  page,
}) => {
  // SRCH-02, SRCH-04
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Search everything" });
  const results = page.getByRole("listbox", { name: "Search results" });

  await box.fill("cobalt");
  await expect(results.getByRole("group", { name: "Organizations" })).toContainText(
    "Cobalt Freight",
  );
  await expect(results.getByRole("group", { name: "Deals" })).toContainText("Cobalt Freight");

  await box.fill("@keystonefab.com");
  await expect(
    results.getByRole("group", { name: "Contacts" }).getByRole("option").first(),
  ).toBeVisible();

  await box.fill("cobalt");
  await expect(results.getByRole("group", { name: "Organizations" })).toBeVisible();
  await box.press("ArrowDown");
  await box.press("ArrowUp");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.getByRole("heading", { name: "Cobalt Freight", level: 1 })).toBeVisible();
});

test("Esc closes; nonsense shows No matches; an inactive record isn't found", async ({ page }) => {
  // SRCH-03, SRCH-04, SRCH-05
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Search everything" });
  await box.fill("zzqxj");
  await expect(page.getByText("No matches")).toBeVisible();
  await box.press("Escape");
  await expect(page.getByText("No matches")).toHaveCount(0);
  // The seed's inactive organization.
  await box.fill("Harbor & Pine");
  await expect(page.getByText("No matches")).toBeVisible();
});

test("part of a name in any case finds an organization, a contact and a deal", async ({
  page,
  api,
}) => {
  // SRCH-02, SRCH-06, success criterion 4
  const org = await api.post("/organizations", { name: unique("Quokka Logistics") });
  await api.post("/contacts", { name: unique("Ingrid Quokkason"), organization_id: org.id });
  await api.post("/deals", { name: unique("Fleet renewal"), organization_id: org.id, value: 900 });
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Search everything" });
  const results = page.getByRole("listbox", { name: "Search results" });
  for (const q of ["QUOKKA", "quokka", "uOkKa"]) {
    await box.fill(q);
    await expect(results.getByRole("group", { name: "Organizations" }), q).toContainText(
      "Quokka Logistics",
    );
    await expect(results.getByRole("group", { name: "Contacts" }), q).toContainText(
      "Ingrid Quokkason",
    );
    await expect(results.getByRole("group", { name: "Deals" }), q).toContainText("Fleet renewal");
  }
});
