import { expect, test } from "./fixtures";
import { LOCAL_PASSWORD, USERS } from "./users";

const menuButton = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: /^Account menu for / });

test("the menu shows the initials, the name and email, and works by keyboard alone", async ({
  page,
}) => {
  // APP-01, APP-07, APP-08, APP-09, LAY-01, LAY-08
  await page.goto("/");
  const button = menuButton(page);
  await expect(button).toHaveAccessibleName("Account menu for Alex Morgan");
  await expect(button).toHaveAttribute("data-initials", "AM");

  await button.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu).toContainText("Alex Morgan");
  await expect(menu).toContainText(USERS.alex.email);
  await expect(page.getByRole("menuitemradio", { name: "Light" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitemradio", { name: "Dark" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(menu).toHaveCount(0);
  await expect(button).toBeFocused();

  await page.keyboard.press("Space");
  await expect(page.getByRole("menuitemradio", { name: "Dark" })).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("signing out shows sign-in, and the next person never sees the last one's data", async ({
  page,
  api,
}) => {
  // AUTH-07
  await page.goto("/");
  await expect(page.getByTestId("summary")).toBeVisible();
  await menuButton(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("accountable-session"))).toBeNull();

  // Every record request after Sam signs in carries Sam's token, from the first one
  const recordRequests: (string | null)[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/") && !url.pathname.startsWith("/api/auth/")) {
      recordRequests.push(request.headers()["authorization"] ?? null);
    }
  });
  await page.getByLabel("Email").fill(USERS.sam.email);
  await page.getByLabel("Password").fill(LOCAL_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(menuButton(page)).toHaveAttribute("data-initials", "SP");
  await expect(menuButton(page)).toHaveAccessibleName("Account menu for Sam Patel");
  await expect(page.getByTestId("summary")).toBeVisible();

  const samToken = await page.evaluate(() => localStorage.getItem("accountable-session"));
  expect(recordRequests.length).toBeGreaterThan(0);
  expect(new Set(recordRequests)).toEqual(new Set([`Bearer ${samToken}`]));
  expect(await api.get("/auth/me")).toMatchObject({ name: "Alex Morgan" });
});

test("another tab of the same browser follows a sign-out and a sign-in as someone else", async ({
  page,
  api,
}) => {
  // AUTH-16
  const other = await page.context().newPage(); // shares this tab's storage, as tabs do
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Typed as Alex");
  await other.goto("/");

  await menuButton(other).click();
  await other.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page).toHaveURL("/organizations");

  await other.getByLabel("Email").fill(USERS.sam.email);
  await other.getByLabel("Password").fill(LOCAL_PASSWORD);
  await other.getByRole("button", { name: "Sign in" }).click();
  await expect(menuButton(page)).toHaveAccessibleName("Account menu for Sam Patel");
  await expect(page.getByRole("dialog")).toHaveCount(0); // Alex's unsaved input is gone
  await expect(page.getByRole("table", { name: "organizations" })).toBeVisible();
  const names = (await api.get<{ name: string }[]>("/organizations")).map((org) => org.name);
  expect(names).not.toContain("Typed as Alex");
  await other.close();
});
