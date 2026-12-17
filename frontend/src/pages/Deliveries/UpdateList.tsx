import { Archive, Pencil, RotateCcw } from "lucide-react";
import type { DeliveryUpdate } from "../../api/types";
import { InactivePill } from "../../components/InactivePill";
import { ProgressBar } from "../../components/ProgressBar";
import { date, shortDate } from "../../lib/format";
import styles from "./Deliveries.module.css";

type Props = {
  updates: DeliveryUpdate[];
  /** False on an inactive deal's delivery: its updates can't be changed (decision 23). */
  canChange: boolean;
  onEdit: (update: DeliveryUpdate) => void;
  onDeactivate: (update: DeliveryUpdate) => void;
  onReactivate: (update: DeliveryUpdate) => void;
};

/** AUTH-11: who added the update, and who last changed it if anyone has. */
function Who({ update }: { update: DeliveryUpdate }) {
  const changed =
    update.updated_at !== update.created_at || update.updated_by_name !== update.created_by_name;
  return (
    <span className={styles.who}>
      Added by {update.created_by_name}
      {changed && (
        <>
          {" · "}Changed by {update.updated_by_name},{" "}
          <span className="num">{shortDate(update.updated_at.slice(0, 10))}</span>
        </>
      )}
    </span>
  );
}

/** DLV-08, LAY-09: the updates, latest first (RULE-19), as the API sends them. */
export function UpdateList({ updates, canChange, onEdit, onDeactivate, onReactivate }: Props) {
  return (
    <ul className={styles.updates} aria-label="Updates">
      {updates.map((update) => {
        const label = `the ${update.stage} update`;
        return (
          <li
            key={update.id}
            className={`${styles.update} ${update.is_active ? "" : styles.inactive}`}
          >
            <div>
              <div className={styles.stage}>
                {update.stage}
                {!update.is_active && <InactivePill />}
              </div>
              <Who update={update} />
            </div>
            <ProgressBar percent={update.percent_complete} />
            <span className={`num ${styles.when}`}>{date(update.reported_on)}</span>
            <div className={styles.rowActions}>
              {canChange && update.is_active && (
                <>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Edit ${label}`}
                    title="Edit"
                    onClick={() => onEdit(update)}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Deactivate ${label}`}
                    title="Deactivate"
                    onClick={() => onDeactivate(update)}
                  >
                    <Archive size={15} aria-hidden="true" />
                  </button>
                </>
              )}
              {canChange && !update.is_active && (
                <button
                  type="button"
                  className="btn btn-quiet"
                  aria-label={`Reactivate ${label}`}
                  onClick={() => onReactivate(update)}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Reactivate
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
