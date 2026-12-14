import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";

const API_PORT = 8001;
const WEB_PORT = 5174;
const DB_PATH = path.join(os.tmpdir(), "accountable-e2e", "accountable.db");

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // In CI, also write an HTML report, which the workflow uploads when the run fails
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: `uv run python -m backend.app.seed && uv run uvicorn backend.app.main:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { ACCOUNTABLE_DB_PATH: DB_PATH },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // --bypass-lock: Vite allows one dev server per project unless told otherwise, and e2e runs beside `npm run dev`.
      command: "npm run dev -w frontend -- --bypass-lock",
      url: `http://localhost:${WEB_PORT}`,
      env: { ACCOUNTABLE_API_PORT: String(API_PORT), ACCOUNTABLE_WEB_PORT: String(WEB_PORT) },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
