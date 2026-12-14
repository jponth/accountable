import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { organization } from "../../test/fixtures";
import { mockFetch, renderWithClient } from "../../test/render";
import { OrganizationsPage } from "./OrganizationsPage";

const acme = organization();
const globex = organization({
  id: 2,
  name: "Globex",
  website: null,
  industry: null,
  open_pipeline_value: 0,
  is_active: false,
});

function setup(preview = { contacts: 2, deals: 1 }) {
  const fetchMock = mockFetch({
    "/api/organizations": [acme, globex],
    "/api/organizations/1/deactivate-preview": preview,
    "/api/organizations/1/deactivate": { ...acme, is_active: false },
    "/api/organizations/2/reactivate": { ...globex, is_active: true },
  });
  renderWithClient(
    <>
      <OrganizationsPage />
      <Toaster />
    </>,
    { path: "/organizations" },
  );
  return { user: userEvent.setup(), fetchMock };
}

function posted(fetchMock: ReturnType<typeof mockFetch>, path: string) {
  return fetchMock.mock.calls.some(
    ([input, init]) => String(input) === `/api${path}` && init?.method === "POST",
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OrganizationsPage", () => {
  it("lists each organization with its website, counts and open pipeline (ORG-01)", async () => {
    setup();
    const table = await screen.findByRole("table", { name: "organizations" });
    const row = within(table).getByText("Acme").closest("tr") as HTMLElement;
    expect(within(row).getByRole("link", { name: "acme.com" })).toHaveAttribute(
      "href",
      "https://acme.com",
    );
    expect(row).toHaveTextContent("Software");
    expect(row).toHaveTextContent("$12,500");
  });

  it("says what else goes inactive before deactivating, then deactivates (RULE-10)", async () => {
    const { user, fetchMock } = setup();
    await user.click(await screen.findByRole("button", { name: "Deactivate Acme" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Deactivate this organization?",
    });
    expect(dialog).toHaveTextContent("This will also make 2 contacts and 1 deal inactive.");
    await user.click(within(dialog).getByRole("button", { name: "Deactivate" }));
    expect(await screen.findByText("Acme is now inactive")).toBeInTheDocument();
    expect(posted(fetchMock, "/organizations/1/deactivate")).toBe(true);
  });

  it("says nothing else changes when there is nothing to cascade to (RULE-10)", async () => {
    const { user } = setup({ contacts: 0, deals: 0 });
    await user.click(await screen.findByRole("button", { name: "Deactivate Acme" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("It has no active contacts or open deals");
  });

  it("reactivates an inactive organization at once (RULE-14, STATE-04)", async () => {
    const { user, fetchMock } = setup();
    await screen.findByRole("table", { name: "organizations" });
    expect(screen.queryByText("Globex")).not.toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: "Show inactive" }));
    await user.click(screen.getByRole("button", { name: "Reactivate Globex" }));
    expect(await screen.findByText("Globex reactivated")).toBeInTheDocument();
    expect(posted(fetchMock, "/organizations/2/reactivate")).toBe(true);
  });

  it("opens the new organization's page after adding it (TBL-03, FORM-03)", async () => {
    const fetchMock = mockFetch({
      "/api/organizations": (_url: URL, init?: RequestInit) =>
        init?.method === "POST" ? organization({ id: 7, name: "Initech" }) : [acme],
    });
    renderWithClient(<OrganizationsPage />, { path: "/organizations" });
    const user = userEvent.setup();
    await screen.findByRole("table", { name: "organizations" });
    await user.click(screen.getByRole("button", { name: "New organization" }));
    await user.type(screen.getByLabelText(/Name/), "Initech");
    await user.type(screen.getByLabelText(/Website/), "initech.com");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("/organizations/7"),
    );
    const [, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(init?.body))).toEqual({
      name: "Initech",
      industry: null,
      website: "initech.com",
      notes: null,
    });
  });

  it("shows an empty state with a button to add the first one (STATE-02)", async () => {
    mockFetch({ "/api/organizations": [] });
    renderWithClient(<OrganizationsPage />, { path: "/organizations" });
    expect(await screen.findByText("No organizations yet")).toBeInTheDocument();
  });

  it("shows an error panel when the list can't load (STATE-03)", async () => {
    mockFetch({});
    renderWithClient(<OrganizationsPage />, { path: "/organizations" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load organizations.");
  });
});

describe("OrganizationsPage when a change fails", () => {
  const serverError = () =>
    new Response(JSON.stringify({ detail: "Server error" }), { status: 500 });

  function renderFailing(routes: Record<string, () => Response>) {
    mockFetch({ "/api/organizations": [acme, globex], ...routes });
    renderWithClient(
      <>
        <OrganizationsPage />
        <Toaster />
      </>,
      { path: "/organizations" },
    );
    return userEvent.setup();
  }

  it("says so when it can't check what else would go inactive", async () => {
    const user = renderFailing({ "/api/organizations/1/deactivate-preview": serverError });
    await user.click(await screen.findByRole("button", { name: "Deactivate Acme" }));
    expect(
      await screen.findByText("Couldn't check what else would change. Try again."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("says so when deactivating fails", async () => {
    const user = renderFailing({
      "/api/organizations/1/deactivate-preview": () =>
        new Response(JSON.stringify({ contacts: 0, deals: 0 })),
      "/api/organizations/1/deactivate": serverError,
    });
    await user.click(await screen.findByRole("button", { name: "Deactivate Acme" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Deactivate" }));
    expect(await screen.findByText("Couldn't deactivate Acme. Try again.")).toBeInTheDocument();
  });

  it("says so when reactivating fails", async () => {
    const user = renderFailing({ "/api/organizations/2/reactivate": serverError });
    await screen.findByRole("table", { name: "organizations" });
    await user.click(screen.getByRole("switch", { name: "Show inactive" }));
    await user.click(screen.getByRole("button", { name: "Reactivate Globex" }));
    expect(await screen.findByText("Couldn't reactivate Globex. Try again.")).toBeInTheDocument();
  });
});
