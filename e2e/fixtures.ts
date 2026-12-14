import { type APIRequestContext, type Page, test as base, expect } from "@playwright/test";

type Fixtures = {
  /** Console messages a test expects, such as the failed request in the rollback test. */
  allowConsoleErrors: RegExp[];
  api: Api;
};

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
  allowConsoleErrors: [[], { option: true }],
  api: async ({ request }, use) => {
    await use(new Api(request));
  },
  page: async ({ page, allowConsoleErrors }, use) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const text = message.text();
      if (!allowConsoleErrors.some((pattern) => pattern.test(text))) errors.push(text);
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
