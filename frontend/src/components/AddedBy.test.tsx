import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AddedBy } from "./AddedBy";

const added = {
  created_by_name: "Jo Smith",
  updated_by_name: "Jo Smith",
  created_at: "2026-12-03T09:15:00",
  updated_at: "2026-12-03T09:15:00",
};

describe("AddedBy", () => {
  it("says who added it and when, and who changed it last and when (AUTH-10)", () => {
    render(
      <AddedBy
        record={{ ...added, updated_by_name: "Sam Lee", updated_at: "2026-12-14T16:00:00" }}
      />,
    );
    expect(screen.getByText(/Added by/)).toHaveTextContent(
      "Added by Jo Smith, Dec 3 · Changed by Sam Lee, Dec 14",
    );
  });

  it("shows only who added it when nobody has changed it since (AUTH-10)", () => {
    render(<AddedBy record={added} />);
    expect(screen.getByText(/Added by/)).toHaveTextContent(/^Added by Jo Smith, Dec 3$/);
  });

  it("counts a change by someone else in the same second (AUTH-10)", () => {
    render(<AddedBy record={{ ...added, updated_by_name: "Sam Lee" }} />);
    expect(screen.getByText(/Added by/)).toHaveTextContent("· Changed by Sam Lee, Dec 3");
  });
});
