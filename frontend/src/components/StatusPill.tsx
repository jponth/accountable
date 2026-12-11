import type { ContactStatus } from "../api/types";
import styles from "./Badges.module.css";

export const STATUS_LABEL: Record<ContactStatus, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export function StatusPill({ status }: { status: ContactStatus }) {
  return <span className={`${styles.pill} ${styles[status]}`}>{STATUS_LABEL[status]}</span>;
}
