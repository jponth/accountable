import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetAuthForTests, startSession } from "../../api/auth";
import { fakeToken } from "../../test/fixtures";
import { mockFetch } from "../../test/render";
import { SignInPage } from "./SignInPage";

const ALEX = { id: "local-alex", name: "Alex Morgan", email: "alex@example.com" };

function backend(mode: "local" | "supabase", signInAnswer?: () => Promise<Response>) {
  mockFetch({
    "/api/auth/config":
      mode === "local" ? { mode } : { mode, url: "https://x.supabase.co", publishable_key: "k" },
    "/api/auth/me": ALEX,
    "/api/auth/local/sign-in":
      signInAnswer ??
      ((_url: URL, init?: RequestInit) =>
        JSON.parse(String(init?.body)).password === "local-only"
          ? { token: fakeToken(ALEX.id), user: ALEX }
          : new Response(JSON.stringify({ detail: "Email or password is wrong." }), {
              status: 401,
            })),
  });
}

async function renderPage(mode: "local" | "supabase" = "local") {
  backend(mode);
  if (mode === "local") await startSession();
  render(<SignInPage />);
  return userEvent.setup();
}

beforeEach(() => {
  resetAuthForTests();
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SignInPage", () => {
  it("has the wordmark, labelled fields and a Sign in button, and no sign-up (AUTH-02)", async () => {
    await renderPage();
    expect(screen.getByRole("heading", { name: /Accountable/ })).toBeInTheDocument();
    expect(screen.getByText("Sign in to your team's CRM")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByText("Ask your team's admin to add you.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByText(/sign up|forgot|reset/i)).not.toBeInTheDocument();
  });

  it("says the details are wrong, keeps the email and clears the password (AUTH-03)", async () => {
    const user = await renderPage();
    await user.type(screen.getByLabelText("Email"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is wrong.");
    expect(screen.getByLabelText("Email")).toHaveValue("alex@example.com");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Password")).toHaveFocus();
  });

  it("reads Signing in... and can't be pressed twice while waiting (AUTH-04)", async () => {
    let answer: (response: Response) => void = () => {};
    backend(
      "local",
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    );
    render(<SignInPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Email"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "local-only");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    const button = await screen.findByRole("button", { name: "Signing in..." });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(fetch).toHaveBeenCalledTimes(2); // the settings, then one sign-in
    answer(
      new Response(JSON.stringify({ detail: "Email or password is wrong." }), { status: 401 }),
    );
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("shows the Local mode tag in local mode only (AUTH-13)", async () => {
    await renderPage("local");
    expect(screen.getByText("Local mode")).toBeInTheDocument();
  });

  it("has no Local mode tag in Supabase mode (AUTH-13)", async () => {
    await renderPage("supabase");
    expect(screen.queryByText("Local mode")).not.toBeInTheDocument();
  });
});
