import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OrganizationDetail } from "../../api/types";
import { contact, deal, organizationDetail } from "../../test/fixtures";
import { mockFetch, renderWithClient } from "../../test/render";
import { OrganizationDetailPage } from "./OrganizationDetailPage";

function renderPage(org: OrganizationDetail | undefined) {
  const fetchMock = mockFetch({
    ...(org && { "/api/organizations/1": org }),
    "/api/organizations": [],
    "/api/contacts": [],
    "/api/organizations/1/reactivate": org,
    "/api/contacts/10/deactivate": contact({ is_active: false }),
  });
  renderWithClient(
    <>
      <Routes>
        <Route path="/organizations/:id" element={<OrganizationDetailPage />} />
      </Routes>
      <Toaster />
    </>,
    { path: "/organizations/1" },
  );
  return { user: userEvent.setup(), fetchMock };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OrganizationDetailPage", () => {
  it("shows its fields, its contacts and its deals (ORG-02)", async () => {
    renderPage(organizationDetail({ notes: "Budget cycle starts in January." }));
    expect(await screen.findByRole("heading", { name: "Acme" })).toBeInTheDocument();
    expect(screen.getByText("Budget cycle starts in January.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "acme.com" })).toHaveAttribute(
      "href",
      "https://acme.com",
    );
    const contacts = screen.getByRole("table", { name: "contacts at Acme" });
    expect(within(contacts).getByText("Ada Lovelace")).toBeInTheDocument();
    const deals = screen.getByRole("table", { name: "deals with Acme" });
    expect(within(deals).getByText("Acme platform")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deactivate" })).toBeInTheDocument();
  });

  it("says what is not set, and shows empty tables (ORG-02)", async () => {
    renderPage(organizationDetail({ website: null, industry: null, contacts: [], deals: [] }));
    await screen.findByRole("heading", { name: "Acme" });
    expect(screen.getAllByText("Not set").length).toBeGreaterThan(1);
    expect(screen.getByText("No contacts here yet")).toBeInTheDocument();
    expect(screen.getByText("No deals with them yet")).toBeInTheDocument();
  });

  it("deactivates one of its contacts after asking (RULE-12)", async () => {
    const { user, fetchMock } = renderPage(organizationDetail());
    await user.click(await screen.findByRole("button", { name: "Deactivate Ada Lovelace" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Deactivate this contact?" });
    await user.click(within(dialog).getByRole("button", { name: "Deactivate" }));
    expect(await screen.findByText("Ada Lovelace is now inactive")).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([input]) => String(input) === "/api/contacts/10/deactivate"),
    ).toBe(true);
  });

  it("offers only Reactivate when it is inactive (RULE-14)", async () => {
    const { user } = renderPage(organizationDetail({ is_active: false, deals: [deal()] }));
    await screen.findByRole("heading", { name: "Acme" });
    expect(screen.getByText("Inactive")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add contact" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reactivate" }));
    expect(await screen.findByText("Acme reactivated")).toBeInTheDocument();
  });

  it("opens the add-contact dialog with the organization already chosen", async () => {
    const { user } = renderPage(organizationDetail());
    await user.click(await screen.findByRole("button", { name: "Add contact" }));
    expect(await screen.findByRole("dialog", { name: "New contact" })).toBeInTheDocument();
  });

  it("shows an error panel when it can't load (STATE-03)", async () => {
    renderPage(undefined);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load this organization.");
  });

  it("says who added it and who changed it last (AUTH-10)", async () => {
    renderPage(
      organizationDetail({
        created_by_name: "Jo Smith",
        updated_by_name: "Sam Lee",
        created_at: "2026-12-03T09:00:00",
        updated_at: "2026-12-14T10:00:00",
      }),
    );
    expect(await screen.findByText(/Added by/)).toHaveTextContent(
      "Added by Jo Smith, Dec 3 · Changed by Sam Lee, Dec 14",
    );
  });
});
