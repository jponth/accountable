import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { FollowUp } from "../../api/types";
import { FollowUps } from "./FollowUps";

function item(id: number, follow_up_date: string, is_overdue: boolean, days: number): FollowUp {
  return {
    id,
    type: "call",
    contact_id: 1,
    contact_name: "Ada",
    deal_id: 2,
    deal_name: "Big deal",
    description: `Task ${id}`,
    occurred_at: "2026-03-01T10:00:00",
    follow_up_date,
    follow_up_done: false,
    follow_up_overdue: false,
    is_active: true,
    created_at: "2026-03-01T10:00:00",
    updated_at: "2026-03-01T10:00:00",
    created_by_name: "Sample data",
    updated_by_name: "Sample data",
    is_overdue,
    days,
  };
}

const data = {
  overdue: [item(1, "2026-03-10", true, 5)],
  upcoming: [item(2, "2026-03-17", false, 2), item(3, "2026-03-15", false, 0)],
};

describe("FollowUps", () => {
  it("lists overdue before upcoming, with tags", () => {
    render(
      <MemoryRouter>
        <FollowUps followups={data} onDone={vi.fn()} />
      </MemoryRouter>,
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((r) => within(r).getByText(/Task/).textContent)).toEqual([
      "Task 1",
      "Task 2",
      "Task 3",
    ]);
    expect(within(rows[0]).getByText("5 days overdue")).toBeInTheDocument();
    expect(within(rows[1]).getByText("in 2 days")).toBeInTheDocument();
    expect(within(rows[2]).getByText("today")).toBeInTheDocument();
    expect(within(rows[0]).getByRole("link", { name: "Ada" })).toHaveAttribute(
      "href",
      "/contacts/1",
    );
    expect(within(rows[0]).getByRole("link", { name: "Big deal" })).toHaveAttribute(
      "href",
      "/deals/2",
    );
  });

  it("calls the mutation when ticked", async () => {
    const onDone = vi.fn().mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <FollowUps followups={data} onDone={onDone} />
      </MemoryRouter>,
    );
    await userEvent.setup().click(screen.getByRole("checkbox", { name: "Mark done: Task 2" }));
    expect(onDone).toHaveBeenCalledWith(2);
    expect(screen.getByRole("checkbox", { name: "Mark done: Task 2" })).toBeChecked();
  });

  it("unticks the box when saving fails", async () => {
    const onDone = vi.fn().mockRejectedValue(new Error("down"));
    render(
      <MemoryRouter>
        <FollowUps followups={data} onDone={onDone} />
      </MemoryRouter>,
    );
    const box = screen.getByRole("checkbox", { name: "Mark done: Task 1" });
    await userEvent.setup().click(box);
    expect(onDone).toHaveBeenCalledWith(1);
    await waitFor(() => expect(box).not.toBeChecked());
  });
});
