import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { contact, dashboard, organization } from "./test/fixtures";
import { mockFetch } from "./test/render";

function renderAt(path: string) {
  window.history.pushState({}, "", path);
  mockFetch({
    "/api/dashboard": dashboard(),
    "/api/organizations": [organization()],
    "/api/contacts": [contact()],
    "/api/deals": [],
  });
  render(<App />);
  return userEvent.setup();
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("has a top bar with the product name, the five sections and New deal (APP-01)", async () => {
    renderAt("/");
    expect(screen.getByRole("link", { name: "Accountable, go to dashboard" })).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Dashboard", "Organizations", "Contacts", "Deals", "Pipeline"]);
    expect(screen.getByRole("button", { name: "New deal" })).toBeInTheDocument();
    expect(await screen.findByTestId("summary")).toBeInTheDocument();
  });

  it("puts the dark mode toggle at the end of the top bar, after New deal (APP-01, LAY-01)", () => {
    renderAt("/");
    const buttons = within(screen.getByRole("banner")).getAllByRole("button");
    expect(buttons.slice(-2).map((b) => b.textContent || b.getAttribute("aria-label"))).toEqual([
      "New deal",
      "Switch to dark mode",
    ]);
  });

  it("moves between screens and changes the URL (APP-02)", async () => {
    const user = renderAt("/");
    await user.click(screen.getByRole("link", { name: "Contacts" }));
    expect(await screen.findByRole("heading", { name: "Contacts" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/contacts");
  });

  it("opens the screen the URL names, so refresh works (APP-02)", async () => {
    renderAt("/organizations");
    expect(await screen.findByRole("table", { name: "organizations" })).toBeInTheDocument();
  });

  it("opens the New deal dialog from the top bar (APP-01)", async () => {
    const user = renderAt("/");
    await user.click(screen.getByRole("button", { name: "New deal" }));
    expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
  });

  it("shows a not-found page with a way back for an unknown address", () => {
    renderAt("/nowhere");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
  });
});
