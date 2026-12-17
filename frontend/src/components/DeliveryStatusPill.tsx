import type { DeliveryStatus } from "../api/types";
import { DELIVERY_STATUS_LABEL } from "../lib/deliveryStatus";
import styles from "./Badges.module.css";

const PILL_CLASS: Record<DeliveryStatus, string> = {
  not_started: styles.notStarted,
  started: styles.started,
  work_in_progress: styles.workInProgress,
  completed: styles.completed,
};

/** COL-08 */
export function DeliveryStatusPill({ status }: { status: DeliveryStatus }) {
  return (
    <span className={`${styles.pill} ${PILL_CLASS[status]}`}>{DELIVERY_STATUS_LABEL[status]}</span>
  );
}
