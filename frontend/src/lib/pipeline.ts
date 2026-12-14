/** Pure functions for the pipeline board: grouping, totals and the drop math. */
import type { Deal, Stage } from "../api/types";
import { STAGES, isOpenStage, stageInfo } from "./stages";

export type Board = Record<Stage, Deal[]>;

export type Move = {
  dealId: number;
  stage: Stage;
  /** The card directly above the drop, if any. */
  beforeId: number | null;
  /** The card directly below the drop, if any. */
  afterId: number | null;
};

export type ColumnTotals = {
  count: number;
  value: number;
  expected: number;
  closedThisMonth: number;
};

export function groupByStage(deals: Deal[]): Board {
  const board = Object.fromEntries(STAGES.map((s) => [s.key, [] as Deal[]])) as Board;
  for (const deal of deals) board[deal.stage].push(deal);
  for (const stage of STAGES)
    board[stage.key].sort((a, b) => a.position - b.position || a.id - b.id);
  return board;
}

export function columnTotals(column: Deal[], today: string): ColumnTotals {
  const month = today.slice(0, 7);
  return {
    count: column.length,
    value: column.reduce((sum, d) => sum + d.value, 0),
    expected: Math.round(column.reduce((sum, d) => sum + d.expected_revenue, 0)),
    closedThisMonth: column.filter((d) => d.close_date?.slice(0, 7) === month).length,
  };
}

/** Open deals only: Won and Lost are left out. */
export function boardTotals(deals: Deal[]): { value: number; expected: number } {
  const open = deals.filter((d) => isOpenStage(d.stage));
  return {
    value: open.reduce((sum, d) => sum + d.value, 0),
    expected: Math.round(open.reduce((sum, d) => sum + d.expected_revenue, 0)),
  };
}

/** The neighbors of a card dropped at `index` in `column` (the column without that card). */
export function neighborsAt(
  column: Deal[],
  index: number,
): { beforeId: number | null; afterId: number | null } {
  return {
    beforeId: column[index - 1]?.id ?? null,
    afterId: column[index]?.id ?? null,
  };
}

function positionBetween(before: number | null, after: number | null): number {
  if (before === null && after === null) return 1;
  if (before === null) return after! - 1;
  if (after === null) return before + 1;
  return (before + after) / 2;
}

/** The deals list after a move, as the server will make it. Doesn't change its input. */
export function applyMove(deals: Deal[], move: Move, today: string): Deal[] {
  const positionOf = (id: number | null) =>
    id === null ? null : (deals.find((d) => d.id === id)?.position ?? null);
  const position = positionBetween(positionOf(move.beforeId), positionOf(move.afterId));
  return deals.map((deal) => {
    if (deal.id !== move.dealId) return deal;
    const next: Deal = { ...deal, position, stage: move.stage };
    if (move.stage !== deal.stage) {
      next.probability = stageInfo(move.stage).probability;
      if (!isOpenStage(move.stage)) next.close_date = today;
    }
    next.expected_revenue = (next.value * next.probability) / 100;
    next.is_late = isOpenStage(next.stage) && next.is_late;
    return next;
  });
}
