/**
 * Who is signed in (AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06, AUTH-07, AUTH-15,
 * AUTH-16 in docs/specs/accounts.md).
 *
 * Works the same way in both modes the backend can be in: in Supabase mode supabase-js signs
 * in and keeps the session renewed; in local mode the backend's local sign-in gives a token
 * that is kept in localStorage. Either way the backend's /api/auth/me says who the token is.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { queryClient } from "./queryClient";
import type { AuthConfig, User } from "./types";

export const LOCAL_TOKEN_KEY = "accountable-session";
export const WRONG_DETAILS = "Email or password is wrong.";
export const CANT_CHECK = "Can't check who is signed in right now. Try again in a moment.";
/** Waits between tries when the backend can't check a token (AUTH-15). */
export const RETRY_DELAYS_MS = [1000, 3000];

export type Session =
  | { status: "loading"; mode: AuthConfig["mode"] | null; user: null }
  | { status: "signedOut"; mode: AuthConfig["mode"]; user: null }
  | { status: "signedIn"; mode: AuthConfig["mode"]; user: User };

let session: Session = { status: "loading", mode: null, user: null };
let config: AuthConfig | null = null;
let supabase: SupabaseClient | null = null;
const listeners = new Set<() => void>();

function setSession(next: Session) {
  session = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The signed-in user, or null, or loading while the app finds out. */
export function useSession(): Session {
  return useSyncExternalStore(subscribe, () => session);
}

export class SignInError extends Error {}

/** The backend couldn't say whose the token is: a network error or anything but a 401. */
class CantCheck extends Error {}

export const SESSION_CHANGED = "You signed out or in as someone else in another tab.";

/** AUTH-16: the browser's session now belongs to someone else, or no one, so this tab's
 * request isn't sent: it would go out under the other person's name. */
export class SessionChanged extends Error {
  constructor() {
    super(SESSION_CHANGED);
  }
}

// ---------------------------------------------------------------- storage

function readLocalToken(): string | null {
  try {
    return localStorage.getItem(LOCAL_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeLocalToken(token: string | null) {
  try {
    if (token) localStorage.setItem(LOCAL_TOKEN_KEY, token);
    else localStorage.removeItem(LOCAL_TOKEN_KEY);
  } catch {
    // Storage is blocked: the session lasts for this page only
  }
}

function supabaseClient(settings: AuthConfig): SupabaseClient {
  // One client per page: supabase-js warns about two, and both would renew the session.
  supabase ??= createClient(settings.url ?? "", settings.publishable_key ?? "", {
    auth: { persistSession: true, autoRefreshToken: true },
  });
  return supabase;
}

// ---------------------------------------------------------------- talking to the backend

async function loadConfig(): Promise<AuthConfig> {
  config ??= await (await fetch("/api/auth/config")).json();
  return config as AuthConfig;
}

/** The user the backend says the token belongs to, or null if it refuses it (a 401). Throws
 * CantCheck on anything else, since the token may still be good (AUTH-15). */
async function whoIs(token: string): Promise<User | null> {
  let response: Response;
  try {
    response = await fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new CantCheck();
  }
  if (response.status === 401) return null;
  if (!response.ok) throw new CantCheck();
  return (await response.json()) as User;
}

/** whoIs, tried again after each of RETRY_DELAYS_MS while the backend can't check. */
async function whoIsWithRetries(token: string): Promise<User | null> {
  for (const delay of RETRY_DELAYS_MS) {
    try {
      return await whoIs(token);
    } catch (error) {
      if (!(error instanceof CantCheck)) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  return whoIs(token);
}

/** The token the browser holds, renewed first if it's about to expire. Shared by every tab. */
async function storedToken(): Promise<string | null> {
  if (config?.mode === "supabase" && supabase) {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }
  return readLocalToken();
}

/** Who a token names (its `sub`), read without checking it: only the backend checks tokens. */
export function tokenSubject(token: string | null): string | null {
  try {
    const payload = token?.split(".")[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const sub = (JSON.parse(json) as { sub?: unknown }).sub;
    return typeof sub === "string" ? sub : null;
  } catch {
    return null;
  }
}

/** The token to send with each API request. Throws SessionChanged, and follows the change,
 * if another tab has signed out or signed in as someone else since this tab's session began. */
export async function getToken(): Promise<string | null> {
  const token = await storedToken();
  if (session.status === "signedIn" && tokenSubject(token) !== session.user.id) {
    followOtherTab();
    throw new SessionChanged();
  }
  return token;
}

// ---------------------------------------------------------------- other tabs (AUTH-16)

let following = false;

/** Another tab changed who is signed in: drop everything this tab shows, unsaved input
 * included, and show whoever the browser's session now belongs to, or sign-in. */
function followOtherTab(): void {
  if (following || !config) return;
  following = true;
  queryClient.clear();
  toast.dismiss();
  const mode = config.mode;
  setSession({ status: "loading", mode, user: null });
  void identify(mode).finally(() => {
    following = false;
  });
}

function onStorageChange(event: StorageEvent): void {
  if (event.key !== LOCAL_TOKEN_KEY && event.key !== null) return;
  if (session.status === "loading") return;
  if (tokenSubject(readLocalToken()) !== (session.user?.id ?? null)) followOtherTab();
}

function watchOtherTabs(settings: AuthConfig): void {
  if (settings.mode === "local") {
    window.addEventListener("storage", onStorageChange);
    return;
  }
  supabaseClient(settings).auth.onAuthStateChange((event, next) => {
    // The session couldn't be renewed, or was ended in another tab (AUTH-06)
    if (event === "SIGNED_OUT" && session.status === "signedIn") endSession();
    else if (next && session.status === "signedIn" && next.user.id !== session.user.id)
      followOtherTab();
  });
}

// ---------------------------------------------------------------- the session

/** Finds out who is signed in, from a session kept by an earlier visit (AUTH-05). */
export async function startSession(): Promise<void> {
  let settings: AuthConfig;
  try {
    settings = await loadConfig();
  } catch {
    setSession({ status: "signedOut", mode: "local", user: null });
    return;
  }
  watchOtherTabs(settings);
  await identify(settings.mode);
}

/** Asks the backend whose the browser's token is, and shows that person or sign-in. */
async function identify(mode: AuthConfig["mode"]): Promise<void> {
  const token = await storedToken();
  let user: User | null = null;
  try {
    user = token ? await whoIsWithRetries(token) : null;
  } catch {
    // AUTH-15: the token may be fine, so keep it for the next visit or refresh
    setSession({ status: "signedOut", mode, user: null });
    toast.error(CANT_CHECK);
    return;
  }
  if (user) setSession({ status: "signedIn", mode, user });
  else await clearSession(mode);
}

async function localSignIn(email: string, password: string): Promise<string> {
  const response = await fetch("/api/auth/local/sign-in", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (response.status === 401) throw new SignInError(WRONG_DETAILS);
  if (!response.ok) throw new SignInError(`Sign-in failed (${response.status})`);
  const { token } = (await response.json()) as { token: string };
  writeLocalToken(token);
  return token;
}

async function supabaseSignIn(settings: AuthConfig, email: string, password: string) {
  const { data, error } = await supabaseClient(settings).auth.signInWithPassword({
    email,
    password,
  });
  // Supabase answers 400 for a wrong email or a wrong password alike (AUTH-03)
  if (error?.status === 400) throw new SignInError(WRONG_DETAILS);
  if (error || !data.session) throw new SignInError(error?.message ?? "Sign-in failed");
  return data.session.access_token;
}

/** Signs in, or throws a SignInError with the message to show. */
export async function signIn(email: string, password: string): Promise<User> {
  let settings: AuthConfig;
  let token: string;
  try {
    settings = await loadConfig();
    token =
      settings.mode === "local"
        ? await localSignIn(email, password)
        : await supabaseSignIn(settings, email, password);
  } catch (error) {
    if (error instanceof SignInError) throw error;
    throw new SignInError("Can't reach the server. Is it running?");
  }
  let user: User | null;
  try {
    user = await whoIs(token);
  } catch {
    throw new SignInError(CANT_CHECK);
  }
  if (!user) throw new SignInError("Sign-in failed");
  queryClient.clear();
  setSession({ status: "signedIn", mode: settings.mode, user });
  return user;
}

/** Forgets the session and everything fetched with it, before anything else can draw. */
async function clearSession(mode: AuthConfig["mode"]) {
  queryClient.clear();
  toast.dismiss();
  writeLocalToken(null);
  setSession({ status: "signedOut", mode, user: null });
  if (mode === "supabase" && supabase) await supabase.auth.signOut({ scope: "local" });
}

/** AUTH-07: "Sign out" in the user menu. */
export async function signOut(): Promise<void> {
  await clearSession(config?.mode ?? "local");
}

/** AUTH-06: the API refused the token, so the session is over. */
export function endSession(): void {
  if (session.status === "signedOut") return;
  void clearSession(config?.mode ?? "local");
}

/** For tests: forget the loaded settings and the session, as a new page would. */
export function resetAuthForTests() {
  window.removeEventListener("storage", onStorageChange);
  following = false;
  config = null;
  supabase = null;
  session = { status: "loading", mode: null, user: null };
}
