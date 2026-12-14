import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deal, organization } from "../../test/fixtures";
import { mockFetch, renderWithClient } from "../../test/render";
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

describe("DealsPage table", () => {
  const deals = [
    deal({ id: 1, name: "Won deal", stage: "won", close_date: null }),
    deal({ id: 2, name: "New deal", stage: "new", is_late: true, close_date: "2026-01-05" }),
    deal({ id: 3, name: "Proposal deal", stage: "proposal", contact_name: null }),
  ];

  function renderTable() {
    const fetchMock = mockFetch({
      "/api/deals": deals,
      "/api/deals/3": (_url: URL, init?: RequestInit) =>
        init?.method === "PATCH" ? { ...deals[2], name: "Renamed" } : deals[2],
      "/api/organizations": [organization()],
      "/api/contacts": [],
    });
    renderWithClient(<DealsPage />, { path: "/deals" });
    return { user: userEvent.setup(), fetchMock };
  }

  const rowNames = () =>
    within(screen.getByRole("table", { name: "deals" }))
      .getAllByRole("link")
      .map((a) => a.textContent);

  it("sorts stages in pipeline order, not alphabetically (DEAL-01, TBL-02)", async () => {
    const { user } = renderTable();
    await screen.findByRole("table", { name: "deals" });
    await user.click(screen.getByRole("button", { name: /Stage/ }));
    expect(rowNames()).toEqual(["New deal", "Proposal deal", "Won deal"]);
  });

  it("marks a late close date (DEAL-02)", async () => {
    renderTable();
    const table = await screen.findByRole("table", { name: "deals" });
    const row = within(table).getByText("New deal").closest("tr") as HTMLElement;
    expect(within(row).getByText("Late")).toBeInTheDocument();
  });

  it("saves an edit to the deal it was opened on (TBL-03, FORM-03)", async () => {
    const { user, fetchMock } = renderTable();
    await user.click(await screen.findByRole("button", { name: "Edit Proposal deal" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
    const name = within(dialog).getByLabelText(/Deal name/);
    await user.clear(name);
    await user.type(name, "Renamed");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(true),
    );
    const [input, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "PATCH")!;
    expect(String(input)).toBe("/api/deals/3");
    expect(JSON.parse(String(init?.body))).toMatchObject({ name: "Renamed", stage: "proposal" });
  });
});
