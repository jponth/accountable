import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockFetch } from "../test/render";
import {
  LOCAL_TOKEN_KEY,
  SignInError,
  endSession,
  getToken,
  resetAuthForTests,
  signIn,
  signOut,
  startSession,
} from "./auth";
import { queryClient } from "./queryClient";

const supabaseAuth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  onAuthStateChange: vi.fn(),
}));
const createClient = vi.hoisted(() => vi.fn(() => ({ auth: supabaseAuth })));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

const ALEX = { id: "local-alex", name: "Alex Morgan", email: "alex@example.com" };
const JO = { id: "uuid-jo", name: "Jo Smith", email: "jo@example.com" };

function backend(mode: "local" | "supabase", tokens: Record<string, object>) {
  return mockFetch({
    "/api/auth/config":
      mode === "local"
        ? { mode }
        : { mode, url: "https://x.supabase.co", publishable_key: "sb_publishable_x" },
    "/api/auth/me": (_url: URL, init?: RequestInit) => {
      const token = new Headers(init?.headers).get("Authorization")?.replace("Bearer ", "") ?? "";
      return tokens[token] ?? new Response("{}", { status: 401 });
    },
    "/api/auth/local/sign-in": (_url: URL, init?: RequestInit) =>
      JSON.parse(String(init?.body)).password === "local-only"
        ? { token: "alex-token", user: ALEX }
        : new Response(JSON.stringify({ detail: "Email or password is wrong." }), {
            status: 401,
          }),
  });
}

/** The session as the app sees it, read through the hook's store. */
async function session() {
  const { renderHook } = await import("@testing-library/react");
  const { useSession } = await import("./auth");
  return renderHook(() => useSession()).result.current;
}

beforeEach(() => {
  resetAuthForTests();
  localStorage.clear();
  queryClient.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("local mode", () => {
  it("signs in and keeps the token across a reload (AUTH-05, AUTH-12)", async () => {
    backend("local", { "alex-token": ALEX });
    await startSession();
    expect((await session()).status).toBe("signedOut");
    await expect(signIn("alex@example.com", "local-only")).resolves.toEqual(ALEX);
    expect(localStorage.getItem(LOCAL_TOKEN_KEY)).toBe("alex-token");

    resetAuthForTests(); // a reload: the page forgets everything but storage
    await startSession();
    const after = await session();
    expect(after.status).toBe("signedIn");
    expect(after.user).toEqual(ALEX);
    expect(after.mode).toBe("local");
    await expect(getToken()).resolves.toBe("alex-token");
  });

  it("says the details are wrong without saying which (AUTH-03)", async () => {
    backend("local", {});
    const failure = signIn("alex@example.com", "nope");
    await expect(failure).rejects.toBeInstanceOf(SignInError);
    await expect(signIn("alex@example.com", "nope")).rejects.toThrow("Email or password is wrong.");
  });

  it("treats a token the backend refuses as signed out", async () => {
    backend("local", {});
    localStorage.setItem(LOCAL_TOKEN_KEY, "stale");
    await startSession();
    expect((await session()).status).toBe("signedOut");
    expect(localStorage.getItem(LOCAL_TOKEN_KEY)).toBeNull();
  });

  it("signing out clears the token and every cached record (AUTH-07)", async () => {
    backend("local", { "alex-token": ALEX });
    await signIn("alex@example.com", "local-only");
    queryClient.setQueryData(["deals"], [{ id: 1 }]);
    await signOut();
    expect(localStorage.getItem(LOCAL_TOKEN_KEY)).toBeNull();
    expect(queryClient.getQueryData(["deals"])).toBeUndefined();
    expect((await session()).status).toBe("signedOut");
  });

  it("ends the session when the API refuses the token (AUTH-06)", async () => {
    backend("local", { "alex-token": ALEX });
    await signIn("alex@example.com", "local-only");
    queryClient.setQueryData(["organizations"], [{ id: 1 }]);
    endSession();
    await vi.waitFor(async () => expect((await session()).status).toBe("signedOut"));
    expect(queryClient.getQueryData(["organizations"])).toBeUndefined();
    expect(localStorage.getItem(LOCAL_TOKEN_KEY)).toBeNull();
  });

  it("says the server can't be reached when it can't", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(signIn("a@b.c", "x")).rejects.toThrow("Can't reach the server");
    await startSession();
    expect((await session()).status).toBe("signedOut");
  });
});

describe("Supabase mode", () => {
  it("signs in through supabase-js with the publishable key (AUTH-05)", async () => {
    backend("supabase", { "jwt-jo": JO });
    supabaseAuth.getSession.mockResolvedValue({ data: { session: null } });
    supabaseAuth.signInWithPassword.mockResolvedValue({
      data: { session: { access_token: "jwt-jo" } },
      error: null,
    });
    await startSession();
    expect(createClient).toHaveBeenCalledWith(
      "https://x.supabase.co",
      "sb_publishable_x",
      expect.objectContaining({
        auth: expect.objectContaining({ persistSession: true, autoRefreshToken: true }),
      }),
    );
    await expect(signIn("jo@example.com", "pw")).resolves.toEqual(JO);
    expect(supabaseAuth.signInWithPassword).toHaveBeenCalledWith({
      email: "jo@example.com",
      password: "pw",
    });
    expect((await session()).mode).toBe("supabase");
    expect(localStorage.getItem(LOCAL_TOKEN_KEY)).toBeNull();
  });

  it("keeps a session supabase-js kept, and sends its token (AUTH-05)", async () => {
    backend("supabase", { "jwt-jo": JO });
    supabaseAuth.getSession.mockResolvedValue({ data: { session: { access_token: "jwt-jo" } } });
    await startSession();
    expect((await session()).user).toEqual(JO);
    await expect(getToken()).resolves.toBe("jwt-jo");
  });

  it("shows Supabase's wrong-details answer as the one message (AUTH-03)", async () => {
    backend("supabase", {});
    supabaseAuth.getSession.mockResolvedValue({ data: { session: null } });
    supabaseAuth.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { status: 400, message: "Invalid login credentials" },
    });
    await expect(signIn("jo@example.com", "bad")).rejects.toThrow("Email or password is wrong.");
  });

  it("signing out ends the Supabase session too (AUTH-07)", async () => {
    backend("supabase", { "jwt-jo": JO });
    supabaseAuth.getSession.mockResolvedValue({ data: { session: { access_token: "jwt-jo" } } });
    await startSession();
    await signOut();
    expect(supabaseAuth.signOut).toHaveBeenCalled();
    expect((await session()).status).toBe("signedOut");
  });

  it("goes to sign-in when supabase-js can't renew the session (AUTH-06)", async () => {
    backend("supabase", { "jwt-jo": JO });
    supabaseAuth.getSession.mockResolvedValue({ data: { session: { access_token: "jwt-jo" } } });
    await startSession();
    const onChange = supabaseAuth.onAuthStateChange.mock.calls[0][0] as (event: string) => void;
    onChange("SIGNED_OUT");
    await vi.waitFor(async () => expect((await session()).status).toBe("signedOut"));
  });
});
