import { ArrowRight, Archive, Mail, Pencil, Phone, StickyNote } from "lucide-react";
import { Link } from "react-router-dom";
import type { Activity, ActivityType } from "../api/types";
import { dateTime, shortDate } from "../lib/format";
import { EmptyState } from "./EmptyState";
import styles from "./Timeline.module.css";

export const TYPE_LABEL: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage change",
};

export function ActivityIcon({ type }: { type: ActivityType }) {
  const Icon = { note: StickyNote, call: Phone, email: Mail, stage_change: ArrowRight }[type];
  return (
    <span
      className={`${styles.icon} ${type === "stage_change" ? styles.stageIcon : ""}`}
      title={TYPE_LABEL[type]}
    >
      <Icon size={14} aria-hidden="true" />
      <span className="visually-hidden">{TYPE_LABEL[type]}</span>
    </span>
  );
}

function followUpClass(activity: Activity): string {
  if (activity.follow_up_done) return styles.followUpDone;
  return activity.follow_up_overdue ? styles.followUpOverdue : styles.followUp;
}

type Props = {
  activities: Activity[];
  /** Which record this timeline belongs to, so links point at the other one. */
  context: "contact" | "deal";
  onEdit: (activity: Activity) => void;
  onDeactivate: (activity: Activity) => void;
  emptyAction?: React.ReactNode;
};

/** Newest first, whatever order the activities arrive in. */
export function Timeline({ activities, context, onEdit, onDeactivate, emptyAction }: Props) {
  const sorted = [...activities].sort(
    (a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.id - a.id,
  );
  if (sorted.length === 0) return <EmptyState line="Nothing logged yet" action={emptyAction} />;
  return (
    <ol className={styles.list} aria-label="Timeline">
      {sorted.map((activity) => (
        <li key={activity.id} className={styles.item}>
          <ActivityIcon type={activity.type} />
          <div>
            <p className={styles.description}>{activity.description}</p>
            <div className={styles.meta}>
              <span className="num">{dateTime(activity.occurred_at)}</span>
              <span>Added by {activity.created_by_name}</span>
              {context === "contact" && activity.deal_id && activity.deal_name && (
                <Link to={`/deals/${activity.deal_id}`}>{activity.deal_name}</Link>
              )}
              {context === "deal" && activity.contact_id && activity.contact_name && (
                <Link to={`/contacts/${activity.contact_id}`}>{activity.contact_name}</Link>
              )}
              {activity.follow_up_date && (
                <span className={followUpClass(activity)}>
                  Follow up {shortDate(activity.follow_up_date)}
                  {activity.follow_up_done ? " (done)" : ""}
                  {activity.follow_up_overdue ? ", overdue" : ""}
                </span>
              )}
            </div>
          </div>
          {activity.type !== "stage_change" ? (
            <div className={styles.actions}>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Edit ${TYPE_LABEL[activity.type].toLowerCase()}: ${activity.description}`}
                title="Edit"
                onClick={() => onEdit(activity)}
              >
                <Pencil size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-btn danger"
                aria-label={`Deactivate ${TYPE_LABEL[activity.type].toLowerCase()}: ${activity.description}`}
                title="Deactivate"
                onClick={() => onDeactivate(activity)}
              >
                <Archive size={14} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className={styles.actions}>
              <button
                type="button"
                className="icon-btn danger"
                aria-label={`Deactivate stage change: ${activity.description}`}
                title="Deactivate"
                onClick={() => onDeactivate(activity)}
              >
                <Archive size={14} aria-hidden="true" />
              </button>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
