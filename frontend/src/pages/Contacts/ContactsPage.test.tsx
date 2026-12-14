import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contact, organization } from "../../test/fixtures";
import { mockFetch, renderWithClient } from "../../test/render";
import { ContactsPage } from "./ContactsPage";

const ada = contact();
const bob = contact({
  id: 11,
  name: "Bob Byte",
  status: "customer",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
});

function renderPage(path = "/contacts") {
  const fetchMock = mockFetch({
    "/api/contacts": (_url: URL, init?: RequestInit) =>
      init?.method === "POST" ? contact({ id: 12, name: "Cy Cypher" }) : [ada, bob],
    "/api/organizations": [organization()],
  });
  renderWithClient(<ContactsPage />, { path });
  return { user: userEvent.setup(), fetchMock };
}

const names = () =>
  within(screen.getByRole("table", { name: "contacts" }))
    .queryAllByRole("link")
    .filter((a) => !a.getAttribute("href")?.startsWith("mailto:"))
    .map((a) => a.textContent);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ContactsPage", () => {
  it("lists name, organization, job title, email, phone and status (CON-01)", async () => {
    renderPage();
    const table = await screen.findByRole("table", { name: "contacts" });
    const row = within(table).getByText("Ada Lovelace").closest("tr") as HTMLElement;
    expect(row).toHaveTextContent("Acme");
    expect(row).toHaveTextContent("CTO");
    expect(within(row).getByRole("link", { name: "ada@acme.com" })).toHaveAttribute(
      "href",
      "mailto:ada@acme.com",
    );
    expect(row).toHaveTextContent("+1 (555) 200-1000");
    expect(row).toHaveTextContent("Lead");
  });

  it("filters by status and keeps the filter in the URL (CON-02, APP-02)", async () => {
    const { user } = renderPage();
    await screen.findByRole("table", { name: "contacts" });
    expect(names()).toEqual(["Ada Lovelace", "Bob Byte"]);
    await user.click(screen.getByRole("radio", { name: "Customer" }));
    expect(names()).toEqual(["Bob Byte"]);
    expect(screen.getByTestId("location")).toHaveTextContent("/contacts?status=customer");
    await user.click(screen.getByRole("radio", { name: "All" }));
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/contacts$/);
  });

  it("starts filtered when the URL has a status (CON-02, APP-02)", async () => {
    renderPage("/contacts?status=lead");
    await screen.findByRole("table", { name: "contacts" });
    expect(names()).toEqual(["Ada Lovelace"]);
    expect(screen.getByRole("radio", { name: "Lead" })).toBeChecked();
  });

  it("opens the new contact's page after adding one (TBL-03)", async () => {
    const { user, fetchMock } = renderPage();
    await screen.findByRole("table", { name: "contacts" });
    await user.click(screen.getByRole("button", { name: "New contact" }));
    await user.type(screen.getByLabelText(/Name/), "Cy Cypher");
    await user.selectOptions(screen.getByLabelText(/Status/), "qualified");
    await user.type(screen.getByLabelText(/Email/), "cy@acme.com");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/contacts/12"));
    const [, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(init?.body))).toMatchObject({
      name: "Cy Cypher",
      status: "qualified",
      email: "cy@acme.com",
      organization_id: null,
    });
  });

  it("opens the edit dialog with the contact's values", async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Ada Lovelace" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit contact" });
    expect(within(dialog).getByLabelText(/Name/)).toHaveValue("Ada Lovelace");
    expect(within(dialog).getByLabelText(/Job title/)).toHaveValue("CTO");
  });

  it("shows an empty state when there are no contacts (STATE-02)", async () => {
    mockFetch({ "/api/contacts": [] });
    renderWithClient(<ContactsPage />, { path: "/contacts" });
    expect(await screen.findByText("No contacts yet")).toBeInTheDocument();
  });

  it("shows an error panel when the list can't load (STATE-03)", async () => {
    mockFetch({});
    renderWithClient(<ContactsPage />, { path: "/contacts" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load contacts.");
  });
});
