import { expect, test } from "@playwright/test";
import { type ExpectedFailure, isExpectedFailure } from "./fixtures";

// NFR-05: the console check lets through only the failed requests a test names.
const REFUSED = "Failed to load resource: the server responded with a status of 401 (Unauthorized)";
const SIGN_IN = "http://localhost:5174/api/auth/local/sign-in";
const expected: ExpectedFailure[] = [{ url: /\/api\/auth\/local\/sign-in$/, status: 401 }];

test("the named request, refused with the named status, is let through", () => {
  expect(isExpectedFailure(REFUSED, SIGN_IN, expected)).toBe(true);
});

test("anything else still fails the test", () => {
  const cases: [string, string][] = [
    [REFUSED, "http://localhost:5174/api/deals"], // the same status from another request
    [REFUSED.replace("401 (Unauthorized)", "500 (Internal Server Error)"), SIGN_IN],
    ["Failed to load resource: net::ERR_FAILED", SIGN_IN], // blocked, not refused
    ["Uncaught TypeError: x is undefined", SIGN_IN], // a script error from the same page
    ["Warning: something 401 /api/auth/local/sign-in", SIGN_IN], // looks alike, isn't one
  ];
  for (const [text, url] of cases) expect(isExpectedFailure(text, url, expected), text).toBe(false);
});

test("a blocked request is let through only where a test blocks requests", () => {
  const blocked: ExpectedFailure[] = [{ url: /\/src\//, blocked: true }];
  const text = "Failed to load resource: net::ERR_FAILED";
  expect(isExpectedFailure(text, "http://localhost:5174/src/main.tsx", blocked)).toBe(true);
  expect(isExpectedFailure(text, "http://localhost:5174/api/health", blocked)).toBe(false);
});
