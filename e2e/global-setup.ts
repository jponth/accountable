/**
 * Signs in local mode's two test users once, through the API, and saves each as a storage
 * state, so every test starts signed in without typing a password (AUTH-12).
 */
import fs from "node:fs";
import path from "node:path";
import { API_URL, LOCAL_PASSWORD, USERS, WEB_URL, storageStatePath } from "./users";

export default async function globalSetup() {
  for (const [key, user] of Object.entries(USERS)) {
    const response = await fetch(`${API_URL}/api/auth/local/sign-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password: LOCAL_PASSWORD }),
    });
    if (!response.ok) throw new Error(`Couldn't sign in ${user.email}: ${response.status}`);
    const { token } = (await response.json()) as { token: string };
    const file = storageStatePath(key as keyof typeof USERS);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const state = {
      cookies: [],
      origins: [{ origin: WEB_URL, localStorage: [{ name: "accountable-session", value: token }] }],
    };
    fs.writeFileSync(file, JSON.stringify(state, null, 2));
  }
}
