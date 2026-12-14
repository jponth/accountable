import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { mockFetch, renderWithClient } from "../test/render";
import { GlobalSearch } from "./GlobalSearch";

const results = {
  organizations: [{ id: 1, name: "Acme", industry: "Retail" }],
  contacts: [{ id: 2, name: "Ada Acme", email: "ada@acme.io", organization_name: "Acme" }],
  deals: [{ id: 3, name: "Acme rollout", organization_name: "Acme", stage: "proposal" }],
};
const empty = { organizations: [], contacts: [], deals: [] };

function setup() {
  const fetchMock = mockFetch({
    "/api/search": (url: URL) =>
      url.searchParams.get("q")?.toLowerCase().startsWith("ac") ? results : empty,
  });
  renderWithClient(
    <>
      <GlobalSearch />
      <input aria-label="Other field" />
    </>,
  );
  return {
    user: userEvent.setup(),
    fetchMock,
    box: screen.getByRole("combobox", { name: "Search everything" }),
  };
}

describe("GlobalSearch", () => {
  it("focuses on / but not while typing in another field", async () => {
    const { user, box } = setup();
    await user.keyboard("/");
    expect(box).toHaveFocus();
    expect(box).toHaveValue("");
    await user.click(screen.getByLabelText("Other field"));
    await user.keyboard("/");
    expect(screen.getByLabelText("Other field")).toHaveValue("/");
    expect(box).not.toHaveFocus();
  });

  it("does nothing below 2 characters", async () => {
    const { user, box, fetchMock } = setup();
    await user.type(box, "a");
    await new Promise((r) => setTimeout(r, 200));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("groups results; arrows and Enter open one; Esc closes", async () => {
    const { user, box } = setup();
    await user.type(box, "ac");
    const list = await screen.findByRole("listbox");
    expect(
      within(list)
        .getAllByRole("group")
        .map((g) => g.getAttribute("aria-labelledby") && within(g).getAllByRole("option").length),
    ).toEqual([1, 1, 1]);
    expect(within(list).getByRole("group", { name: "Contacts" })).toHaveTextContent("Ada Acme");
    expect(screen.getByRole("option", { name: /Retail/ })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(box).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: /Acme rollout/ }).id,
    );
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("location")).toHaveTextContent("/deals/3");

    await user.click(box);
    await user.type(box, "ac");
    await screen.findByRole("listbox");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  it('says "No matches"', async () => {
    const { user, box } = setup();
    await user.type(box, "zzz");
    expect(await screen.findByText("No matches")).toBeInTheDocument();
  });
});
