import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import type { Deal, Stage } from "../../api/types";
import { moneyShort } from "../../lib/format";
import type { ColumnTotals } from "../../lib/pipeline";
import { stageInfo } from "../../lib/stages";
import { DealCard } from "./DealCard";
import styles from "./Pipeline.module.css";

type Props = {
  stage: Stage;
  deals: Deal[];
  totals: ColumnTotals;
  /** The largest column value on the board, for the bar's length. */
  maxValue: number;
  onAdd: (stage: Stage) => void;
  onMoveTo: (deal: Deal, stage: Stage) => void;
  onEdit: (deal: Deal) => void;
};

export function columnId(stage: Stage) {
  return `column-${stage}`;
}

export function PipelineColumn({ stage, deals, totals, maxValue, onAdd, onMoveTo, onEdit }: Props) {
  const info = stageInfo(stage);
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage), data: { stage } });
  const width = maxValue > 0 ? `${Math.max((totals.value / maxValue) * 100, 2)}%` : "2%";

  return (
    <section
      className={`${styles.column} ${isOver ? styles.columnOver : ""}`}
      aria-labelledby={`${columnId(stage)}-name`}
      data-testid={columnId(stage)}
    >
      <div className={styles.head}>
        <h2 className={styles.name} id={`${columnId(stage)}-name`}>
          <span className={styles.square} style={{ background: info.color }} aria-hidden="true" />
          {info.label}
          <span className={styles.count} aria-label={`${totals.count} deals`}>
            {totals.count}
          </span>
        </h2>
        <div className={styles.vals}>
          <div>
            <span className="small muted">Value</span>
            <b data-testid={`${stage}-value`}>{moneyShort(totals.value)}</b>
          </div>
          {info.isOpen ? (
            <div>
              <span className="small muted">Expected</span>
              <b data-testid={`${stage}-expected`}>{moneyShort(totals.expected)}</b>
            </div>
          ) : (
            <div>
              <span className="small muted">This month</span>
              <b data-testid={`${stage}-this-month`}>
                {totals.closedThisMonth} {totals.closedThisMonth === 1 ? "deal" : "deals"}
              </b>
            </div>
          )}
        </div>
      </div>
      <div className={styles.barTrack} aria-hidden="true">
        <div className={styles.bar} style={{ width, background: info.color }} />
      </div>
      <SortableContext items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className={styles.cards}>
          {deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} onMoveTo={onMoveTo} onEdit={onEdit} />
          ))}
          {deals.length === 0 && <p className={styles.emptyColumn}>No deals at this stage yet</p>}
          {/* Inside the drop area so it sits under the last card, as in the mockup, while the area still fills the column. */}
          <button
            type="button"
            className={styles.addRow}
            onClick={() => onAdd(stage)}
            aria-label={`Add deal in ${info.label}`}
          >
            <Plus size={13} aria-hidden="true" />
            Add deal
          </button>
        </div>
      </SortableContext>
    </section>
  );
}
