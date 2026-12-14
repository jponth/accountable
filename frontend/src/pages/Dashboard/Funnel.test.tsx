import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { FunnelStep } from "../../api/types";
import { Funnel } from "./Funnel";

const steps: FunnelStep[] = [
  { stage: "new", count: 4, reached_value: 100000, carried_share: null },
  { stage: "qualified", count: 3, reached_value: 80000, carried_share: 0.8 },
  { stage: "proposal", count: 2, reached_value: 20000, carried_share: 0.25 },
  { stage: "negotiation", count: 1, reached_value: 10000, carried_share: 0.5 },
];

describe("Funnel", () => {
  it("sizes each step against the first", () => {
    render(<Funnel steps={steps} />);
    const height = (stage: string) =>
      parseFloat(
        screen
          .getByTestId(`funnel-value-${stage}`)
          .nextElementSibling!.getAttribute("style")!
          .match(/height: ([\d.]+)px/)![1],
      );
    expect(height("new")).toBe(150);
    expect(height("qualified")).toBe(120);
    expect(height("proposal")).toBe(58); // never smaller than the minimum
    expect(screen.getByTestId("funnel-value-new")).toHaveTextContent("$100K");
  });

  it("shows the share carried forward between steps", () => {
    render(<Funnel steps={steps} />);
    expect(screen.getByTestId("carry-qualified")).toHaveTextContent("80%");
    expect(screen.getByTestId("carry-proposal")).toHaveTextContent("25%");
    expect(screen.queryByTestId("carry-new")).toBeNull();
    expect(
      screen.getByRole("listitem", {
        name: /Qualified: \$80,000 reached this stage, 3 deals here, 80% of the stage before/,
      }),
    ).toBeInTheDocument();
  });
});
