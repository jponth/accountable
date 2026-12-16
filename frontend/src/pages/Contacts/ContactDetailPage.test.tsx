import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ContactDetail } from "../../api/types";
import { activity, contactDetail, deal } from "../../test/fixtures";
import { mockFetch, renderWithClient } from "../../test/render";
import { ContactDetailPage } from "./ContactDetailPage";

function renderPage(contact: ContactDetail | undefined) {
  const fetchMock = mockFetch({
    ...(contact && { "/api/contacts/10": contact }),
    "/api/organizations": [],
    "/api/activities": activity({ id: 2000 }),
    "/api/activities/1000": activity(),
    "/api/activities/1000/deactivate": activity({ is_active: false }),
    "/api/contacts/10/reactivate": contact,
  });
  renderWithClient(
    <>
      <Routes>
        <Route path="/contacts/:id" element={<ContactDetailPage />} />
      </Routes>
      <Toaster />
    </>,
    { path: "/contacts/10" },
  );
  return { user: userEvent.setup(), fetchMock };
}

function sentBody(fetchMock: ReturnType<typeof mockFetch>, path: string, method: string) {
  const call = fetchMock.mock.calls.find(
    ([input, init]) => String(input) === `/api${path}` && init?.method === method,
  );
  return call && JSON.parse(String(call[1]?.body));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ContactDetailPage", () => {
  it("shows the contact's fields, organization link, deals and timeline (CON-03)", async () => {
    renderPage(contactDetail({ deals: [deal({ is_late: true })] }));
    expect(await screen.findByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/1");
    expect(screen.getByRole("link", { name: "ada@acme.com" })).toBeInTheDocument();
    const deals = screen.getByRole("heading", { name: "Deals" }).closest("section") as HTMLElement;
    expect(within(deals).getByRole("link", { name: "Acme platform" })).toHaveAttribute(
      "href",
      "/deals/100",
    );
    expect(within(deals).getByText("Late")).toBeInTheDocument();
    const timeline = screen.getByRole("list", { name: "Timeline" });
    expect(within(timeline).getByText("Talked through pricing")).toBeInTheDocument();
  });

  it("says what isn't set when the contact has no details or deals", async () => {
    renderPage(
      contactDetail({
        organization_id: null,
        organization_name: null,
        job_title: null,
        email: null,
        phone: null,
        deals: [],
        timeline: [],
      }),
    );
    await screen.findByRole("heading", { name: "Ada Lovelace" });
    expect(screen.getByText("None")).toBeInTheDocument();
    expect(screen.getAllByText("Not set")).toHaveLength(3);
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
    expect(screen.getByText("Nothing logged yet")).toBeInTheDocument();
  });

  it("logs an activity on this contact (CON-03, FORM-03)", async () => {
    const { user, fetchMock } = renderPage(contactDetail());
    await user.click(await screen.findByRole("button", { name: "Log activity" }));
    const dialog = await screen.findByRole("dialog", { name: "Log activity" });
    await user.selectOptions(within(dialog).getByLabelText(/Type/), "email");
    await user.type(within(dialog).getByLabelText(/Description/), "Sent the proposal");
    await user.click(within(dialog).getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Activity logged")).toBeInTheDocument();
    expect(sentBody(fetchMock, "/activities", "POST")).toMatchObject({
      type: "email",
      description: "Sent the proposal",
      contact_id: 10,
      deal_id: null,
      follow_up_date: null,
      follow_up_done: false,
    });
  });

  it("edits an activity, including marking its follow-up done (TL-03)", async () => {
    const { user, fetchMock } = renderPage(
      contactDetail({ timeline: [activity({ follow_up_date: "2026-03-20" })] }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Edit call: Talked through pricing" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Edit activity" });
    expect(within(dialog).getByLabelText(/When/)).toHaveValue("2026-03-02T09:30");
    await user.click(within(dialog).getByRole("checkbox", { name: /Follow-up done/ }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Activity saved")).toBeInTheDocument();
    expect(sentBody(fetchMock, "/activities/1000", "PATCH")).toMatchObject({
      follow_up_date: "2026-03-20",
      follow_up_done: true,
    });
  });

  it("deactivates an activity after asking (TL-03, RULE-12)", async () => {
    const { user } = renderPage(contactDetail());
    await user.click(
      await screen.findByRole("button", { name: "Deactivate call: Talked through pricing" }),
    );
    const dialog = await screen.findByRole("alertdialog", { name: "Deactivate this activity?" });
    await user.click(within(dialog).getByRole("button", { name: "Deactivate" }));
    expect(await screen.findByText("This call is now inactive")).toBeInTheDocument();
  });

  it("offers Reactivate and no logging when the contact is inactive (RULE-14)", async () => {
    const { user } = renderPage(contactDetail({ is_active: false, organization_is_active: false }));
    await screen.findByRole("heading", { name: "Ada Lovelace" });
    expect(screen.queryByRole("button", { name: "Log activity" })).not.toBeInTheDocument();
    expect(screen.getAllByText("Inactive")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Reactivate" }));
    await waitFor(() => expect(screen.getByText("Ada Lovelace reactivated")).toBeInTheDocument());
  });

  it("shows an error panel when it can't load (STATE-03)", async () => {
    renderPage(undefined);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load this contact.");
  });

  it("says who added it, and only that when nobody changed it since (AUTH-10)", async () => {
    renderPage(
      contactDetail({
        created_by_name: "Jo Smith",
        updated_by_name: "Jo Smith",
        created_at: "2026-12-03T09:00:00",
        updated_at: "2026-12-03T09:00:00",
        timeline: [],
      }),
    );
    expect(await screen.findByText(/Added by/)).toHaveTextContent(/^Added by Jo Smith, Dec 3$/);
  });
});
