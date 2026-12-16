import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { Activity } from "../api/types";
import { Timeline } from "./Timeline";

function activity(id: number, occurred_at: string, extra: Partial<Activity> = {}): Activity {
  return {
    id,
    type: "note",
    contact_id: 1,
    contact_name: "Ada",
    deal_id: null,
    deal_name: null,
    description: `Entry ${id}`,
    occurred_at,
    follow_up_date: null,
    follow_up_done: false,
    follow_up_overdue: false,
    is_active: true,
    created_at: occurred_at,
    updated_at: occurred_at,
    created_by_name: "Alex Morgan",
    updated_by_name: "Alex Morgan",
    ...extra,
  };
}

const activities = [
  activity(1, "2026-03-01T09:00:00"),
  activity(2, "2026-03-10T15:30:00", {
    type: "stage_change",
    description: "Moved from New to Qualified",
  }),
  activity(3, "2026-03-05T11:00:00", { type: "call", follow_up_date: "2026-03-20" }),
];

function setup() {
  render(
    <MemoryRouter>
      <Timeline activities={activities} context="contact" onEdit={vi.fn()} onDeactivate={vi.fn()} />
    </MemoryRouter>,
  );
  return screen.getAllByRole("listitem");
}

describe("Timeline", () => {
  it("lists newest first, with type, date and time", () => {
    const items = setup();
    expect(items.map((i) => within(i).getByText(/Entry|Moved/).textContent)).toEqual([
      "Moved from New to Qualified",
      "Entry 3",
      "Entry 1",
    ]);
    expect(within(items[1]).getByText("Call")).toBeInTheDocument();
    expect(within(items[1]).getByText("Mar 5, 2026, 11:00")).toBeInTheDocument();
  });

  it("gives stage-change entries no Edit", () => {
    const items = setup();
    expect(within(items[0]).queryByRole("button", { name: /Edit/ })).toBeNull();
    expect(within(items[1]).getByRole("button", { name: /Edit/ })).toBeInTheDocument();
    expect(within(items[1]).getByRole("button", { name: /Deactivate/ })).toBeInTheDocument();
  });

  it("shows the follow-up date", () => {
    const items = setup();
    expect(within(items[1]).getByText("Follow up Mar 20")).toBeInTheDocument();
  });

  it("marks an overdue follow-up in words and in the alert color (TL-02, RULE-08)", () => {
    render(
      <MemoryRouter>
        <Timeline
          activities={[
            activity(1, "2026-03-01T09:00:00", {
              follow_up_date: "2026-03-10",
              follow_up_overdue: true,
            }),
          ]}
          context="contact"
          onEdit={vi.fn()}
          onDeactivate={vi.fn()}
        />
      </MemoryRouter>,
    );
    const tag = screen.getByText("Follow up Mar 10, overdue");
    expect(tag.className).toMatch(/followUpOverdue/);
  });

  it("says who added each entry (TL-02, AUTH-11)", () => {
    render(
      <MemoryRouter>
        <Timeline
          activities={[
            activity(1, "2026-03-01T09:00:00", { created_by_name: "Alex Morgan" }),
            activity(2, "2026-03-02T09:00:00", {
              type: "stage_change",
              created_by_name: "Sam Patel",
            }),
          ]}
          context="contact"
          onEdit={vi.fn()}
          onDeactivate={vi.fn()}
        />
      </MemoryRouter>,
    );
    const items = within(screen.getByRole("list", { name: "Timeline" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Added by Sam Patel");
    expect(items[1]).toHaveTextContent("Added by Alex Morgan");
  });
});
