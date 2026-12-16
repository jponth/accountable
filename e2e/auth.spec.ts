import { expect, signedOut, test } from "./fixtures";
import { API_URL, LOCAL_PASSWORD, USERS } from "./users";

const OPEN_PATHS = ["/api/health", "/api/auth/config", "/api/auth/local/sign-in"];

/** Base64url JSON, one part of a token. */
function b64(value: object) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

async function signIn(page: import("@playwright/test").Page, password = LOCAL_PASSWORD) {
  await page.getByLabel("Email").fill(USERS.alex.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("signed out", () => {
  test.use(signedOut);

  for (const [path, landed] of [
    ["/", { name: /day, / }],
    ["/organizations", { name: "Organizations" }],
    ["/contacts", { name: "Contacts" }],
    ["/deals", { name: "Deals" }],
    ["/pipeline", { name: "Pipeline" }],
    ["/organizations/1", { name: "Northwind Analytics" }],
  ] as const) {
    test(`${path} shows sign-in, then the page asked for`, async ({ page }) => {
      // AUTH-01, AUTH-02, success criterion 2
      await page.goto(path);
      await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
      await expect(page).toHaveURL(path);
      await signIn(page);
      await expect(page.getByRole("heading", { level: 1, ...landed })).toBeVisible();
      await expect(page).toHaveURL(path);
    });
  }

  test.describe("with the refused sign-in in the console", () => {
    test.use({ expectedFailures: [{ url: /\/api\/auth\/local\/sign-in$/, status: 401 }] });

    test("a wrong password says so, keeps the email and clears the password", async ({ page }) => {
      // AUTH-03
      await page.goto("/");
      await signIn(page, "not-it");
      await expect(page.getByRole("alert")).toHaveText("Email or password is wrong.");
      await expect(page.getByLabel("Email")).toHaveValue(USERS.alex.email);
      await expect(page.getByLabel("Password")).toHaveValue("");
    });
  });

  test("the sign-in screen shows the Local mode tag and no sign-up", async ({ page }) => {
    // AUTH-02, AUTH-13
    await page.goto("/");
    await expect(page.getByText("Local mode")).toBeVisible();
    await expect(page.getByRole("link")).toHaveCount(0);
  });

  test("every API route refuses without a token", async ({ request }) => {
    // AUTH-08: the routes come from the backend's own list, so a new one is covered
    const schema = await (await request.get(`${API_URL}/openapi.json`)).json();
    let checked = 0;
    for (const [path, operations] of Object.entries<Record<string, unknown>>(schema.paths)) {
      if (OPEN_PATHS.includes(path)) continue;
      for (const method of Object.keys(operations)) {
        const url = `${API_URL}${path.replace(/\{[^}]+\}/g, "1")}`;
        const response = await request.fetch(url, { method, data: {} });
        expect(response.status(), `${method} ${path}`).toBe(401);
        expect(await response.json()).toEqual({ detail: "Not signed in" });
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(25);
  });
});

test("a refresh stays signed in, with the Local mode tag in the top bar", async ({ page }) => {
  // AUTH-05, AUTH-13
  await page.goto("/deals");
  await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
  await expect(page.getByRole("banner").getByText("Local mode")).toBeVisible();
});

test.describe("when the session ends", () => {
  // The first request after the token stops being valid is refused
  test.use({ expectedFailures: [{ url: /\/api\/organizations(\?|$)/, status: 401 }] });

  test("the next request goes back to sign-in, at the same URL", async ({ page }) => {
    // AUTH-06
    await page.goto("/contacts");
    await expect(page.getByRole("table", { name: "contacts" })).toBeVisible();
    // Still Alex's, but no longer accepted, as when it expires or its key changes
    const refused = `${b64({ alg: "HS256" })}.${b64({ sub: "local-alex" })}.bad-signature`;
    await page.evaluate((token) => localStorage.setItem("accountable-session", token), refused);
    await page.getByRole("navigation", { name: "Sections" }).getByText("Organizations").click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page).toHaveURL("/organizations");
  });
});
