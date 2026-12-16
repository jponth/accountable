import { describe, expect, it } from "vitest";
import type { Deal, Stage } from "../api/types";
import { applyMove, boardTotals, columnTotals, groupByStage, neighborsAt } from "./pipeline";

let nextId = 1;
function deal(stage: Stage, value: number, position: number, extra: Partial<Deal> = {}): Deal {
  const probability = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }[
    stage
  ];
  return {
    id: nextId++,
    name: `Deal ${nextId}`,
    organization_id: 1,
    organization_name: "Org",
    organization_is_active: true,
    contact_id: null,
    contact_name: null,
    stage,
    value,
    probability,
    close_date: "2026-04-01",
    position,
    expected_revenue: (value * probability) / 100,
    is_late: false,
    is_active: true,
    deactivated_with_org_id: null,
    created_at: "2026-01-01T00:00:00",
    updated_at: "2026-01-01T00:00:00",
    created_by_name: "Sample data",
    updated_by_name: "Sample data",
    ...extra,
  };
}

const TODAY = "2026-03-15";

describe("totals", () => {
  const deals = [
    deal("new", 1000, 1),
    deal("new", 3000, 2),
    deal("proposal", 4000, 1),
    deal("won", 9000, 1, { close_date: "2026-03-02" }),
    deal("won", 5000, 2, { close_date: "2026-02-20" }),
    deal("lost", 7000, 1, { close_date: "2026-03-10" }),
  ];

  it("totals one column", () => {
    const board = groupByStage(deals);
    expect(columnTotals(board.new, TODAY)).toEqual({
      count: 2,
      value: 4000,
      expected: 400,
      closedThisMonth: 0,
    });
    expect(columnTotals(board.won, TODAY)).toMatchObject({
      count: 2,
      value: 14000,
      closedThisMonth: 1,
    });
  });

  it("leaves Won and Lost out of the board total", () => {
    expect(boardTotals(deals)).toEqual({ value: 8000, expected: 2400 });
  });
});

describe("neighborsAt", () => {
  const column = [deal("new", 1, 1), deal("new", 1, 2), deal("new", 1, 3)];
  const [a, b, c] = column.map((d) => d.id);

  it("finds the cards above and below a drop", () => {
    expect(neighborsAt(column, 0)).toEqual({ beforeId: null, afterId: a });
    expect(neighborsAt(column, 1)).toEqual({ beforeId: a, afterId: b });
    expect(neighborsAt(column, 3)).toEqual({ beforeId: c, afterId: null });
    expect(neighborsAt([], 0)).toEqual({ beforeId: null, afterId: null });
  });
});

describe("applyMove", () => {
  it("moves across columns, with the new stage's probability", () => {
    const a = deal("new", 2000, 1);
    const b = deal("proposal", 1000, 1);
    const c = deal("proposal", 1000, 2);
    const input = [a, b, c];
    const frozen = JSON.stringify(input);
    const result = applyMove(
      input,
      { dealId: a.id, stage: "proposal", beforeId: b.id, afterId: c.id },
      TODAY,
    );
    const moved = result.find((d) => d.id === a.id)!;
    expect(moved.stage).toBe("proposal");
    expect(moved.probability).toBe(50);
    expect(moved.expected_revenue).toBe(1000);
    expect(moved.position).toBe(1.5);
    expect(groupByStage(result).proposal.map((d) => d.id)).toEqual([b.id, a.id, c.id]);
    expect(JSON.stringify(input)).toBe(frozen); // input not mutated
  });

  it("moves within a column, keeping probability", () => {
    const a = deal("qualified", 1000, 1, { probability: 33 });
    const b = deal("qualified", 1000, 2);
    const result = applyMove(
      [a, b],
      { dealId: a.id, stage: "qualified", beforeId: b.id, afterId: null },
      TODAY,
    );
    expect(groupByStage(result).qualified.map((d) => d.id)).toEqual([b.id, a.id]);
    expect(result.find((d) => d.id === a.id)!.probability).toBe(33);
  });

  it("closes the deal today when it goes to Won, and it's no longer late", () => {
    const a = deal("negotiation", 1000, 1, { is_late: true, close_date: "2026-03-01" });
    const [moved] = applyMove(
      [a],
      { dealId: a.id, stage: "won", beforeId: null, afterId: null },
      TODAY,
    );
    expect(moved.close_date).toBe(TODAY);
    expect(moved.is_late).toBe(false);
    expect(moved.position).toBe(1);
  });
});
