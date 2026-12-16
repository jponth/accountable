/** Local mode's built-in test users (AUTH-12), and where their signed-in state is kept. */
import fs from "node:fs";
import path from "node:path";

export const API_PORT = 8001;
export const WEB_PORT = 5174;
export const API_URL = `http://127.0.0.1:${API_PORT}`;
export const WEB_URL = `http://localhost:${WEB_PORT}`;
export const LOCAL_PASSWORD = "local-only";

export const USERS = {
  alex: { name: "Alex Morgan", initials: "AM", email: "alex@example.com" },
  sam: { name: "Sam Patel", initials: "SP", email: "sam@example.com" },
};
export type UserKey = keyof typeof USERS;

export function storageStatePath(user: UserKey) {
  return path.join(__dirname, "..", "playwright", ".auth", `${user}.json`);
}

/** The token global-setup saved for this user. */
export function tokenFor(user: UserKey): string {
  const state = JSON.parse(fs.readFileSync(storageStatePath(user), "utf-8"));
  return state.origins[0].localStorage[0].value;
}
