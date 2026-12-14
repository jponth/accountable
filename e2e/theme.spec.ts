import type { Locator, Page } from "@playwright/test";
import { expect, nav, test, unique } from "./fixtures";

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const DARK_PANEL = "rgb(7, 26, 33)";
const DARK_INK = "rgb(205, 216, 219)";
const LIGHT_INK_MUTED = "rgb(79, 106, 117)";
const DARK_INK_MUTED = "rgb(147, 169, 177)";

const html = (page: Page) => page.locator("html");
const toggle = (page: Page, name: string) => page.getByRole("banner").getByRole("button", { name });

function rememberDark(page: Page) {
  return page.addInitScript(() => {
    if (!sessionStorage.getItem("theme-set")) {
      localStorage.setItem("accountable-theme", "dark");
      sessionStorage.setItem("theme-set", "1");
    }
  });
}

/** The fill a chart's axis label is drawn with, as the browser resolves it. */
function axisLabelFill(page: Page) {
  return page
    .getByTestId("revenue-chart")
    .locator(".recharts-yAxis-tick-labels text")
    .first()
    .evaluate((el) => getComputedStyle(el).fill);
}

async function expectBackground(locator: Locator, color: string) {
  await expect(locator).toHaveCSS("background-color", color);
}

test("a fresh browser opens in light mode (APP-03)", async ({ page }) => {
  await page.goto("/");
  await expect(html(page)).not.toHaveAttribute("data-theme");
  await expectBackground(page.locator("body"), LIGHT_PAGE);
  await expect(toggle(page, "Switch to dark mode")).toBeVisible();
});

test("the toggle switches to dark mode at once, and it is remembered (APP-04, APP-05, APP-06)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("revenue-chart")).toBeVisible();
  // Marks this page load, so a reload would be noticed
  await page.evaluate(() => Object.assign(window, { samePageLoad: true }));

  await toggle(page, "Switch to dark mode").click();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expectBackground(page.locator("body"), DARK_PAGE);
  await expectBackground(page.getByRole("region", { name: "Key figures" }), DARK_PANEL);
  expect(await page.evaluate(() => "samePageLoad" in window)).toBe(true);

  await page.reload();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expectBackground(page.locator("body"), DARK_PAGE);

  await toggle(page, "Switch to light mode").click();
  await page.reload();
  await expect(html(page)).not.toHaveAttribute("data-theme");
  await expectBackground(page.locator("body"), LIGHT_PAGE);
});

test("dark mode stays on through every section and a detail page (APP-06)", async ({ page }) => {
  await rememberDark(page);
  await page.goto("/");
  for (const section of ["Organizations", "Contacts", "Deals", "Pipeline", "Dashboard"]) {
    await nav(page, section).click();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await expectBackground(page.locator("body"), DARK_PAGE);
  }
  await nav(page, "Organizations").click();
  await page.getByRole("table", { name: "organizations" }).getByRole("link").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("color", DARK_INK);
});

test.describe("with the app's scripts blocked", () => {
  // Blocking the app's scripts logs failed requests; here they are expected
  test.use({ allowConsoleErrors: [/Failed to load resource/] });

  test("a remembered dark mode is set before the app's code runs, so nothing flashes (APP-05)", async ({
    page,
  }) => {
    await rememberDark(page);
    // Only the inline script in index.html can run
    await page.route(/\/(src|@vite|@react-refresh|@fs|node_modules)\//, (route) => route.abort());
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#root")).toBeEmpty();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
  });
});

test("the toggle can be reached with Tab and pressed with Enter (APP-04, NFR-03)", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "New deal" }).focus();
  await page.keyboard.press("Tab");
  await expect(toggle(page, "Switch to dark mode")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(toggle(page, "Switch to light mode")).toBeFocused();
});

test("charts, dialogs and save confirmations follow dark mode (APP-06, COL-07)", async ({
  page,
}) => {
  await page.goto("/");
  const revenueLine = page.getByTestId("revenue-chart").locator("path.recharts-line-curve").first();
  await expect(revenueLine).toHaveAttribute("stroke", "#06d6a0");
  expect(await axisLabelFill(page)).toBe(LIGHT_INK_MUTED);

  await toggle(page, "Switch to dark mode").click();
  await expect.poll(() => axisLabelFill(page)).toBe(DARK_INK_MUTED);
  // Series keep their color
  await expect(revenueLine).toHaveAttribute("stroke", "#06d6a0");
  await expect(
    page.getByTestId("revenue-chart").locator(".recharts-cartesian-grid line").first(),
  ).toHaveAttribute("stroke", "#1a333c");

  await nav(page, "Organizations").click();
  await page.getByRole("button", { name: "New organization" }).click();
  const dialog = page.getByRole("dialog", { name: "New organization" });
  await expectBackground(dialog, DARK_PANEL);
  await dialog.getByLabel("Name").fill(unique("Dark Org"));
  await dialog.getByRole("button", { name: "Save" }).click();
  const confirmation = page
    .locator("[data-sonner-toast]")
    .filter({ hasText: "Organization saved" });
  await expectBackground(confirmation, DARK_PANEL);
  await expect(confirmation).toHaveCSS("color", DARK_INK);
});
