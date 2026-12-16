import type { Locator, Page } from "@playwright/test";
import { expect, nav, test, unique } from "./fixtures";

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const DARK_PANEL = "rgb(7, 26, 33)";
const DARK_INK = "rgb(205, 216, 219)";
const LIGHT_INK_MUTED = "rgb(79, 106, 117)";
const DARK_INK_MUTED = "rgb(147, 169, 177)";
/** The app's own scripts, blocked to test what the inline script in index.html does alone. */
const APP_SCRIPTS = /\/(src|@vite|@react-refresh|@fs|node_modules)\//;

const html = (page: Page) => page.locator("html");

/** APP-04: the theme is chosen in the user menu. */
async function choose(page: Page, theme: "Light" | "Dark" | "System") {
  await page.getByRole("button", { name: /^Account menu for / }).click();
  await page.getByRole("menuitemradio", { name: theme }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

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

test("a fresh browser is on System and follows the device, without a reload (APP-03, APP-04, decision 14)", async ({
  page,
}) => {
  // success criterion 5
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expectBackground(page.locator("body"), DARK_PAGE);
  await page.evaluate(() => Object.assign(window, { samePageLoad: true }));

  await page.emulateMedia({ colorScheme: "light" });
  await expect(html(page)).not.toHaveAttribute("data-theme");
  await expectBackground(page.locator("body"), LIGHT_PAGE);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => "samePageLoad" in window)).toBe(true);

  await page.getByRole("button", { name: /^Account menu for / }).click();
  await expect(page.getByRole("menuitemradio", { name: "System" })).toBeChecked();
});

test("choosing Dark in the menu switches at once, and it is remembered (APP-04, APP-05, APP-06)", async ({
  page,
}) => {
  // success criterion 5
  await page.goto("/");
  await expect(page.getByTestId("revenue-chart")).toBeVisible();
  // Marks this page load, so a reload would be noticed
  await page.evaluate(() => Object.assign(window, { samePageLoad: true }));

  await choose(page, "Dark");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expectBackground(page.locator("body"), DARK_PAGE);
  await expectBackground(page.getByRole("region", { name: "Key figures" }), DARK_PANEL);
  expect(await page.evaluate(() => "samePageLoad" in window)).toBe(true);

  await page.reload();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expectBackground(page.locator("body"), DARK_PAGE);

  // A light device doesn't matter once Light or Dark is chosen
  await page.emulateMedia({ colorScheme: "dark" });
  await choose(page, "Light");
  await page.reload();
  await expect(html(page)).not.toHaveAttribute("data-theme");
  await expectBackground(page.locator("body"), LIGHT_PAGE);
});

test("the choice survives signing out, on the sign-in screen and after (APP-05, decision 12)", async ({
  page,
}) => {
  await page.goto("/");
  await choose(page, "Dark");
  await page.getByRole("button", { name: /^Account menu for / }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expectBackground(page.locator("body"), DARK_PAGE);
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
  // Blocking the app's scripts logs each blocked request; only those are expected
  test.use({ expectedFailures: [{ url: APP_SCRIPTS, blocked: true }] });

  test("a remembered dark mode is set before the app's code runs, so nothing flashes (APP-05)", async ({
    page,
  }) => {
    await rememberDark(page);
    // Only the inline script in index.html can run
    await page.route(APP_SCRIPTS, (route) => route.abort());
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#root")).toBeEmpty();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
  });

  test("on System, a dark device is dark before the app's code runs (APP-05, decision 14)", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.route(APP_SCRIPTS, (route) => route.abort());
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#root")).toBeEmpty();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
  });
});

test("charts, dialogs and save confirmations follow dark mode (APP-06, COL-07)", async ({
  page,
}) => {
  await page.goto("/");
  const revenueLine = page.getByTestId("revenue-chart").locator("path.recharts-line-curve").first();
  await expect(revenueLine).toHaveAttribute("stroke", "#06d6a0");
  expect(await axisLabelFill(page)).toBe(LIGHT_INK_MUTED);

  await choose(page, "Dark");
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
