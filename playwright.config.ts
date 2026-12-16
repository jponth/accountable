import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";
import { API_PORT, WEB_PORT, WEB_URL, storageStatePath } from "./e2e/users";

const DB_PATH = path.join(os.tmpdir(), "accountable-e2e", "accountable.db");
// NFR-10: always local mode, whatever .env holds, so the tests never reach Supabase.
const LOCAL = { ACCOUNTABLE_LOCAL: "1" };

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [["list"]],
  // Runs after the servers start: signs in Alex and Sam through the API
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: WEB_URL,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    // Every test starts signed in as Alex, unless it says otherwise
    storageState: storageStatePath("alex"),
  },
  webServer: [
    {
      command: `uv run python -m backend.app.seed && uv run uvicorn backend.app.main:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { ...LOCAL, ACCOUNTABLE_DB_PATH: DB_PATH },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // --bypass-lock: Vite allows one dev server per project unless told otherwise, and e2e runs beside `npm run dev`.
      command: "npm run dev -w frontend -- --bypass-lock",
      url: WEB_URL,
      env: {
        ...LOCAL,
        ACCOUNTABLE_API_PORT: String(API_PORT),
        ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
