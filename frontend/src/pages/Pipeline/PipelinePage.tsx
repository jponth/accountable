import {
  type Announcements,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useDeals, useMoveDeal } from "../../api/deals";
import type { Deal, Stage } from "../../api/types";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Skeleton } from "../../components/Skeleton";
import { localToday, money } from "../../lib/format";
import {
  type Move,
  boardTotals,
  columnTotals,
  groupByStage,
  neighborsAt,
} from "../../lib/pipeline";
import { STAGES, stageInfo } from "../../lib/stages";
import { DealForm } from "../Deals/DealForm";
import { DealCardOverlay } from "./DealCard";
import styles from "./Pipeline.module.css";
import { PipelineColumn } from "./PipelineColumn";

type Items = Record<Stage, number[]>;

const stageOfColumn = (id: string | number): Stage | null =>
  typeof id === "string" && id.startsWith("column-") ? (id.slice(7) as Stage) : null;

/** Prefer what's under the pointer; fall back to the nearest corners (also used by keyboard). */
const collision: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  return within.length ? within : closestCorners(args);
};

/**
 * Left and right go to the next column; up and down move within a column (dnd-kit's own getter).
 * dnd-kit's getter compares left edges, and the tilted card's measured rect is a pixel wider,
 * so it would treat cards in the same column as "to the right".
 */
const coordinateGetter: KeyboardCoordinateGetter = (event, args) => {
  if (event.code !== "ArrowRight" && event.code !== "ArrowLeft")
    return sortableKeyboardCoordinates(event, args);
  event.preventDefault();
  const { active, collisionRect, droppableRects, droppableContainers } = args.context;
  if (!active || !collisionRect) return undefined;
  const direction = event.code === "ArrowRight" ? 1 : -1;
  const centerX = collisionRect.left + collisionRect.width / 2;
  let best: {
    distance: number;
    rect: { left: number; top: number; width: number; bottom: number };
  } | null = null;
  for (const entry of droppableContainers.getEnabled()) {
    if (!stageOfColumn(entry.id)) continue;
    const rect = droppableRects.get(entry.id);
    if (!rect) continue;
    const distance = (rect.left + rect.width / 2 - centerX) * direction;
    if (distance <= rect.width / 2) continue;
    if (!best || distance < best.distance) best = { distance, rect };
  }
  if (!best) return undefined;
  const { rect } = best;
  return {
    x: rect.left + (rect.width - collisionRect.width) / 2,
    y: Math.max(rect.top, Math.min(collisionRect.top, rect.bottom - collisionRect.height)),
  };
};

export function PipelinePage() {
  const deals = useDeals(false);
  const move = useMoveDeal();
  const [dragItems, setDragItems] = useState<Items | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [addStage, setAddStage] = useState<Stage | null>(null);
  const [editing, setEditing] = useState<Deal | null>(null);
  const today = localToday();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter }),
  );

  const list = useMemo(() => deals.data ?? [], [deals.data]);
  const byId = useMemo(() => new Map(list.map((d) => [d.id, d])), [list]);
  const board = useMemo(() => groupByStage(list), [list]);
  const serverItems = useMemo(
    () => Object.fromEntries(STAGES.map((s) => [s.key, board[s.key].map((d) => d.id)])) as Items,
    [board],
  );
  const items = dragItems ?? serverItems;

  const findStage = (id: string | number, from: Items = items): Stage | null =>
    stageOfColumn(id) ?? STAGES.find((s) => from[s.key].includes(Number(id)))?.key ?? null;

  function submitMove(next: Move) {
    move.mutate(next, {
      onError: () => toast.error("Couldn't move the deal, so it's back where it was."),
      onSettled: () => setDragItems(null),
    });
  }

  function onDragStart({ active }: DragStartEvent) {
    setActiveId(Number(active.id));
    setDragItems(items);
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !dragItems) return;
    const from = findStage(active.id, dragItems);
    const to = findStage(over.id, dragItems);
    if (!from || !to || from === to) return;
    setDragItems((current) => {
      if (!current) return current;
      const source = current[from].filter((id) => id !== Number(active.id));
      const target = [...current[to]];
      const overIndex = target.indexOf(Number(over.id));
      const index = overIndex >= 0 ? overIndex : target.length;
      target.splice(index, 0, Number(active.id));
      return { ...current, [from]: source, [to]: target };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    const deal = byId.get(Number(active.id));
    if (!over || !dragItems || !deal) {
      setDragItems(null);
      return;
    }
    const stage = findStage(active.id, dragItems);
    if (!stage) {
      setDragItems(null);
      return;
    }
    let column = dragItems[stage];
    const overIndex = column.indexOf(Number(over.id));
    const activeIndex = column.indexOf(Number(active.id));
    if (overIndex >= 0 && overIndex !== activeIndex)
      column = arrayMove(column, activeIndex, overIndex);
    const finalIndex = column.indexOf(Number(active.id));
    const others = column
      .filter((id) => id !== deal.id)
      .map((id) => byId.get(id)!)
      .filter(Boolean);
    const { beforeId, afterId } = neighborsAt(others, finalIndex);

    const original = board[deal.stage].map((d) => d.id);
    if (stage === deal.stage && original.indexOf(deal.id) === finalIndex) {
      setDragItems(null);
      return;
    }
    setDragItems({ ...dragItems, [stage]: column });
    submitMove({ dealId: deal.id, stage, beforeId, afterId });
  }

  /** From the card menu: to the top of another column. */
  function moveTo(deal: Deal, stage: Stage) {
    submitMove({ dealId: deal.id, stage, beforeId: null, afterId: board[stage][0]?.id ?? null });
  }

  const nameOf = (id: string | number | undefined) =>
    id === undefined
      ? ""
      : (byId.get(Number(id))?.name ?? stageInfo(stageOfColumn(id) ?? "new").label);
  const placeOf = (id: string | number) => {
    const stage = findStage(id);
    return stage ? stageInfo(stage).label : "";
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} is over ${placeOf(over.id)}.`
        : `${nameOf(active.id)} is no longer over a column.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} dropped in ${placeOf(over.id)}.`
        : `${nameOf(active.id)} dropped.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };

  if (deals.isError)
    return <ErrorPanel message="Couldn't load the pipeline." onRetry={() => deals.refetch()} />;

  const totals = boardTotals(list);
  const columns = STAGES.map((s) => {
    const columnDeals = items[s.key].map((id) => byId.get(id)).filter((d): d is Deal => Boolean(d));
    // Totals come from the cache, which changes the moment a card drops.
    return { stage: s.key, deals: columnDeals, totals: columnTotals(board[s.key], today) };
  });
  const maxValue = Math.max(...columns.map((c) => c.totals.value), 0);
  const active = activeId !== null ? byId.get(activeId) : undefined;

  return (
    <>
      <div className={styles.toolbar}>
        <h1>Pipeline</h1>
        <div className={styles.totals}>
          <div className={styles.total}>
            <span className="small muted">Open pipeline</span>
            {deals.isPending ? (
              <Skeleton width={120} height={22} />
            ) : (
              <b data-testid="board-value">{money(totals.value)}</b>
            )}
          </div>
          <div className={styles.total}>
            <span className="small muted">Expected revenue</span>
            {deals.isPending ? (
              <Skeleton width={120} height={22} />
            ) : (
              <b data-testid="board-expected">{money(totals.expected)}</b>
            )}
          </div>
        </div>
      </div>
      {deals.isPending ? (
        <div className={styles.board} role="status" aria-label="Loading">
          {STAGES.map((s) => (
            <div key={s.key} className={styles.column}>
              <Skeleton width="60%" height={16} />
              <Skeleton height={40} style={{ marginTop: 12 }} />
              <Skeleton height={56} style={{ marginTop: 16 }} />
              <Skeleton height={56} style={{ marginTop: 6 }} />
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.scroller}>
          <DndContext
            sensors={sensors}
            collisionDetection={collision}
            // Measure columns up front, so the first arrow key after picking up a card already has targets.
            measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            onDragCancel={() => {
              setActiveId(null);
              setDragItems(null);
            }}
            accessibility={{
              announcements,
              screenReaderInstructions: {
                draggable:
                  "To pick up a deal, press space. Use the arrow keys to move it, space to drop it, or escape to cancel.",
              },
            }}
          >
            <div className={styles.board}>
              {columns.map((c) => (
                <PipelineColumn
                  key={c.stage}
                  stage={c.stage}
                  deals={c.deals}
                  totals={c.totals}
                  maxValue={maxValue}
                  onAdd={setAddStage}
                  onMoveTo={moveTo}
                  onEdit={setEditing}
                />
              ))}
            </div>
            <DragOverlay dropAnimation={null}>
              {active ? <DealCardOverlay deal={active} /> : null}
            </DragOverlay>
          </DndContext>
        </div>
      )}
      <DealForm
        open={addStage !== null}
        onOpenChange={(o) => !o && setAddStage(null)}
        fixedStage={addStage ?? undefined}
      />
      <DealForm
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        deal={editing ?? undefined}
      />
    </>
  );
}
