import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithClient } from "../../test/render";
import { DealsPage } from "./DealsPage";

/** Stub fetch: `/api/deals` answers from `deals`, the form's pickers get empty lists. */
function stubFetch(deals: () => Promise<Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const path = new URL(String(input), "http://localhost").pathname;
    if (path === "/api/deals") return deals();
    return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DealsPage states", () => {
  it("shows skeleton blocks while loading, not a spinner on its own", () => {
    stubFetch(() => new Promise<Response>(() => {}));
    renderWithClient(<DealsPage />, { path: "/deals" });
    const loading = screen.getByRole("status", { name: "Loading" });
    expect(loading.children.length).toBeGreaterThan(1);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows a short line and a button to add the first record when empty", async () => {
    stubFetch(async () => json([]));
    renderWithClient(<DealsPage />, { path: "/deals" });
    const line = await screen.findByText("No deals yet");
    const empty = line.parentElement as HTMLElement;
    expect(within(empty).getByRole("button", { name: "New deal" })).toBeInTheDocument();
  });

  it("shows an error panel whose Try again loads the page", async () => {
    let calls = 0;
    stubFetch(async () => (++calls === 1 ? json({ detail: "Server error" }, 500) : json([])));
    renderWithClient(<DealsPage />, { path: "/deals" });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn't load deals.");
    await userEvent.setup().click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No deals yet")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
