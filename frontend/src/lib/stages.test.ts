import { describe, expect, it } from "vitest";
import { OPEN_STAGES, STAGES, stageInfo } from "./stages";

describe("stages", () => {
  it("lists the six stages in order with their probabilities", () => {
    expect(STAGES.map((s) => [s.key, s.label, s.probability])).toEqual([
      ["new", "New", 10],
      ["qualified", "Qualified", 25],
      ["proposal", "Proposal", 50],
      ["negotiation", "Negotiation", 75],
      ["won", "Won", 100],
      ["lost", "Lost", 0],
    ]);
  });

  it("marks only the first four as open", () => {
    expect(OPEN_STAGES).toEqual(["new", "qualified", "proposal", "negotiation"]);
    expect(stageInfo("won").isOpen).toBe(false);
  });

  it("uses the brand series order, Midnight for Won and grey for Lost", () => {
    expect(STAGES.map((s) => s.color)).toEqual([
      "var(--primary)",
      "var(--secondary)",
      "var(--tertiary)",
      "var(--info)",
      "var(--ink)",
      "var(--lost)",
    ]);
  });
});
