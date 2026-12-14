import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { mockFetch, renderWithClient } from "../../test/render";
import { DealForm } from "./DealForm";

const organizations = [
  { id: 1, name: "Acme" },
  { id: 2, name: "Globex" },
];
const contacts = [
  { id: 10, name: "Zed at Acme", organization_id: 1 },
  { id: 11, name: "Amy at Globex", organization_id: 2 },
  { id: 12, name: "Bea at Acme", organization_id: 1 },
];

function setup() {
  mockFetch({ "/api/organizations": organizations, "/api/contacts": contacts });
  renderWithClient(<DealForm open onOpenChange={() => {}} />);
  return userEvent.setup();
}

describe("DealForm", () => {
  it("fills in the stage's probability when the stage changes", async () => {
    const user = setup();
    const probability = screen.getByLabelText(/Probability/);
    expect(probability).toHaveValue(10);
    await user.selectOptions(screen.getByLabelText(/Stage/), "negotiation");
    expect(probability).toHaveValue(75);
    await user.clear(probability);
    await user.type(probability, "60");
    expect(probability).toHaveValue(60);
    await user.selectOptions(screen.getByLabelText(/Stage/), "won");
    expect(probability).toHaveValue(100);
  });

  it("lists the chosen organization's contacts first", async () => {
    const user = setup();
    await waitFor(() => expect(screen.getByRole("option", { name: "Acme" })).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText(/Organization/), "1");
    const picker = screen.getByLabelText(/Main contact/);
    await waitFor(() =>
      expect(within(picker).getByRole("group", { name: "At Acme" })).toBeInTheDocument(),
    );
    const names = within(picker)
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(names).toEqual(["No main contact", "Zed at Acme", "Bea at Acme", "Amy at Globex"]);
  });
});
