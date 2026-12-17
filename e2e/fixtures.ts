import {
  type APIRequestContext,
  type Browser,
  type Page,
  type PlaywrightWorkerArgs,
  test as base,
  expect,
} from "@playwright/test";
import { WEB_URL, storageStatePath, tokenFor, type UserKey } from "./users";

/** A request a test makes fail on purpose: refused with this status, or blocked outright. */
export type ExpectedFailure = { url: RegExp; status: number } | { url: RegExp; blocked: true };

/** NFR-05: the browser's own "Failed to load resource" line for one of these requests is the
 * only console error a test may have. Anything else, even for another URL, still fails it. */
export function isExpectedFailure(text: string, url: string, expected: ExpectedFailure[]) {
  if (!text.startsWith("Failed to load resource:")) return false;
  return expected.some(
    (failure) =>
      failure.url.test(url) &&
      ("status" in failure
        ? text.includes(`status of ${failure.status} (`)
        : text.includes("net::ERR_")),
  );
}

type Fixtures = {
  /** Requests the test makes fail on purpose, such as the save in the rollback test. */
  expectedFailures: ExpectedFailure[];
  /** The API as Alex, who every test is signed in as unless it says otherwise. */
  api: Api;
};

/** For tests that start signed out: `test.use(signedOut)`. */
export const signedOut = { storageState: { cookies: [], origins: [] } };

/** Reads and writes /api directly, to set up data and compare figures. */
export class Api {
  constructor(private request: APIRequestContext) {}

  async get<T = any>(path: string): Promise<T> {
    const response = await this.request.get(`/api${path}`);
    expect(response.ok(), `GET ${path}`).toBeTruthy();
    return response.json();
  }

  async post<T = any>(path: string, body?: unknown): Promise<T> {
    const response = await this.request.post(`/api${path}`, { data: body ?? {} });
    expect(response.ok(), `POST ${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  async put<T = any>(path: string, body: unknown): Promise<T> {
    const response = await this.request.put(`/api${path}`, { data: body });
    expect(response.ok(), `PUT ${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  async patch<T = any>(path: string, body: unknown): Promise<T> {
    const response = await this.request.patch(`/api${path}`, { data: body });
    expect(response.ok(), `PATCH ${path}`).toBeTruthy();
    return response.json();
  }
}

let counter = 0;
/** A name no other test uses. */
export function unique(prefix: string) {
  counter += 1;
  return `${prefix} ${Date.now().toString(36)}${counter}`;
}

/** Every test fails on any console error or page error. */
export const test = base.extend<Fixtures>({
  expectedFailures: [[], { option: true }],
  api: async ({ playwright }, use) => {
    const request = await apiAs(playwright, "alex");
    await use(new Api(request));
    await request.dispose();
  },
  page: async ({ page, expectedFailures }, use) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const { url } = message.location();
      if (!isExpectedFailure(message.text(), url, expectedFailures))
        errors.push(`${message.text()} (${url})`);
    });
    page.on("pageerror", (error) => errors.push(`Page error: ${error.message}`));
    await use(page);
    expect(errors, "console errors").toEqual([]);
  },
});

export { expect };

export function nav(page: Page, name: string) {
  return page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link", { name, exact: true });
}

/** A table row by the text of its first cell. */
export function row(page: Page, name: string) {
  return page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });
}

export function moneyText(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function moneyShortText(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Math.round(value));
}

/** Make an organization with records, through the API. */
export async function makeOrg(api: Api, name = unique("E2E Org")) {
  return api.post("/organizations", { name, industry: "Testing" });
}

/** An API client signed in as this test user. */
export async function apiAs(
  playwright: PlaywrightWorkerArgs["playwright"],
  user: UserKey,
): Promise<APIRequestContext> {
  return playwright.request.newContext({
    baseURL: WEB_URL,
    extraHTTPHeaders: { Authorization: `Bearer ${tokenFor(user)}` },
  });
}

/** A page in a browser of its own, signed in as this test user. */
export async function as(browser: Browser, user: UserKey): Promise<Page> {
  const context = await browser.newContext({ storageState: storageStatePath(user) });
  return context.newPage();
}
