import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { LOCAL_TOKEN_KEY, resetAuthForTests } from "./api/auth";
import { queryClient } from "./api/queryClient";
import {
  contact,
  dashboard,
  deliveryDetail,
  deliveryRow,
  fakeToken,
  organization,
} from "./test/fixtures";
import { mockFetch } from "./test/render";

const ALEX = { id: "local-alex", name: "Alex Morgan", email: "alex@example.com" };
const ALEX_TOKEN = fakeToken(ALEX.id);

function renderAt(path: string, { signedIn = true } = {}) {
  window.history.pushState({}, "", path);
  if (signedIn) localStorage.setItem(LOCAL_TOKEN_KEY, ALEX_TOKEN);
  const fetchMock = mockFetch({
    "/api/auth/config": { mode: "local" },
    "/api/auth/me": (_url: URL, init?: RequestInit) =>
      new Headers(init?.headers).get("Authorization") === `Bearer ${ALEX_TOKEN}`
        ? ALEX
        : new Response(JSON.stringify({ detail: "Not signed in" }), { status: 401 }),
    "/api/auth/local/sign-in": (_url: URL, init?: RequestInit) =>
      JSON.parse(String(init?.body)).password === "local-only"
        ? { token: ALEX_TOKEN, user: ALEX }
        : new Response(JSON.stringify({ detail: "Email or password is wrong." }), {
            status: 401,
          }),
    "/api/dashboard": dashboard(),
    "/api/organizations": [organization()],
    "/api/contacts": [contact()],
    "/api/deals": [],
    "/api/deliveries": [deliveryRow()],
    "/api/deliveries/100": deliveryDetail(),
  });
  render(<App />);
  return { user: userEvent.setup(), fetchMock };
}

function cleanupAndRenderAt(path: string) {
  cleanup();
  queryClient.clear();
  renderAt(path);
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  queryClient.clear();
  resetAuthForTests();
});

describe("App", () => {
  it("has a top bar with the product name, the six sections and New deal (APP-01)", async () => {
    renderAt("/");
    expect(
      await screen.findByRole("link", { name: "Accountable, go to dashboard" }),
    ).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Dashboard", "Organizations", "Contacts", "Deals", "Deliveries", "Pipeline"]);
    expect(screen.getByRole("button", { name: "New deal" })).toBeInTheDocument();
    expect(await screen.findByTestId("summary")).toBeInTheDocument();
  });

  it("ends the top bar with New deal, then the user menu with the initials (APP-01, APP-07, LAY-01)", async () => {
    renderAt("/");
    const banner = await screen.findByRole("banner");
    const buttons = within(banner).getAllByRole("button");
    expect(buttons.slice(-2).map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual([
      "New deal",
      "Account menu for Alex Morgan",
    ]);
    expect(buttons[buttons.length - 1]).toHaveAttribute("data-initials", "AM");
  });

  it("moves between screens and changes the URL (APP-02)", async () => {
    const { user } = renderAt("/");
    await user.click(await screen.findByRole("link", { name: "Contacts" }));
    expect(await screen.findByRole("heading", { name: "Contacts" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/contacts");
  });

  it("opens the screen the URL names, so refresh works (APP-02)", async () => {
    renderAt("/organizations");
    expect(await screen.findByRole("table", { name: "organizations" })).toBeInTheDocument();
  });

  it("opens the Deliveries list and a delivery from their URLs (APP-02)", async () => {
    renderAt("/deliveries");
    expect(await screen.findByRole("table", { name: "deliveries" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "Sections" })).getByRole("link", {
        name: "Deliveries",
      }),
    ).toHaveAttribute("aria-current", "page");
    cleanupAndRenderAt("/deliveries/100");
    expect(await screen.findByRole("heading", { name: "Acme platform" })).toBeInTheDocument();
    expect(screen.getByText("Delivery")).toBeInTheDocument();
  });

  it("opens the New deal dialog from the top bar (APP-01)", async () => {
    const { user } = renderAt("/");
    await user.click(await screen.findByRole("button", { name: "New deal" }));
    expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
  });

  it("shows a not-found page with a way back for an unknown address", async () => {
    renderAt("/nowhere");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
  });

  it("shows sign-in at any URL when signed out, and keeps the URL (AUTH-01)", async () => {
    renderAt("/deals/5", { signedIn: false });
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Sections" })).not.toBeInTheDocument();
    expect(window.location.pathname).toBe("/deals/5");
  });

  it("lands on the page asked for after signing in (AUTH-01)", async () => {
    const { user } = renderAt("/organizations", { signedIn: false });
    await user.type(await screen.findByLabelText("Email"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "local-only");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("table", { name: "organizations" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/organizations");
  });

  it("goes back to sign-in, at the same URL, when the API refuses the token (AUTH-06)", async () => {
    const { fetchMock } = renderAt("/organizations");
    expect(await screen.findByRole("table", { name: "organizations" })).toBeInTheDocument();
    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ detail: "Not signed in" }), { status: 401 }),
    );
    await act(() => queryClient.refetchQueries());
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/organizations");
    expect(localStorage.getItem(LOCAL_TOKEN_KEY)).toBeNull();
  });

  it("shows the Local mode tag in the top bar in local mode (AUTH-13)", async () => {
    renderAt("/");
    const banner = await screen.findByRole("banner");
    expect(within(banner).getByText("Local mode")).toBeInTheDocument();
  });
});
