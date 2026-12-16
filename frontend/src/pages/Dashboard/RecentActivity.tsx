import { Link } from "react-router-dom";
import type { Activity } from "../../api/types";
import { ActivityIcon } from "../../components/Timeline";
import { activityWhen } from "../../lib/format";
import styles from "./Dashboard.module.css";

export function RecentActivity({ activities, today }: { activities: Activity[]; today: string }) {
  if (activities.length === 0) return <p className={styles.none}>Nothing logged yet</p>;
  return (
    <ul className={styles.list} aria-label="Recent activity">
      {activities.map((a) => (
        <li key={a.id} className={`${styles.item} ${styles.activityItem}`}>
          <ActivityIcon type={a.type} />
          <div>
            <div className={styles.what}>{a.description}</div>
            <div className={styles.who}>
              {a.deal_id && a.deal_name ? (
                <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>
              ) : null}
              {a.deal_id && a.contact_id ? ", " : null}
              {a.contact_id && a.contact_name ? (
                <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>
              ) : null}
            </div>
            <div className={styles.addedBy}>Added by {a.created_by_name}</div>
          </div>
          <span className={styles.due}>{activityWhen(a.occurred_at, today)}</span>
        </li>
      ))}
    </ul>
  );
}
