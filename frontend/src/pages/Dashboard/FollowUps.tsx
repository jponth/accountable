import * as Checkbox from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { FollowUp, FollowUps as FollowUpsData } from "../../api/types";
import fieldStyles from "../../components/fields/Fields.module.css";
import { DueTag } from "../../components/LateBadge";
import { relativeDue, shortDate } from "../../lib/format";
import styles from "./Dashboard.module.css";

type Props = {
  followups: FollowUpsData;
  onDone: (id: number) => Promise<unknown>;
};

function Who({ item }: { item: FollowUp }) {
  const parts = [];
  if (item.contact_id && item.contact_name)
    parts.push(
      <Link key="c" to={`/contacts/${item.contact_id}`}>
        {item.contact_name}
      </Link>,
    );
  if (item.deal_id && item.deal_name)
    parts.push(
      <Link key="d" to={`/deals/${item.deal_id}`}>
        {item.deal_name}
      </Link>,
    );
  return (
    <div className={styles.who}>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && ", "}
          {p}
        </span>
      ))}
    </div>
  );
}

/** Overdue first, then upcoming. Ticking the box marks it done. */
export function FollowUps({ followups, onDone }: Props) {
  // Ticked boxes, while saving and until the refreshed list drops the row. A failed save unticks it.
  const [ticked, setTicked] = useState<Set<number>>(() => new Set());
  const items = [...followups.overdue, ...followups.upcoming];
  if (items.length === 0) return <p className={styles.none}>No follow-ups due</p>;

  function setTick(id: number, on: boolean) {
    setTicked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function done(item: FollowUp) {
    if (ticked.has(item.id)) return;
    setTick(item.id, true);
    try {
      await onDone(item.id);
      toast.success("Follow-up done");
    } catch {
      setTick(item.id, false);
      toast.error("Couldn't mark it done. Try again.");
    }
  }

  return (
    <ul className={styles.list} aria-label="Follow-ups">
      {items.map((item) => (
        <li
          key={item.id}
          className={`${styles.item} ${styles.followItem}`}
          data-testid={`followup-${item.id}`}
        >
          <Checkbox.Root
            className={fieldStyles.checkbox}
            aria-label={`Mark done: ${item.description}`}
            checked={ticked.has(item.id)}
            onCheckedChange={(checked) => checked === true && done(item)}
          >
            <Checkbox.Indicator>
              <Check size={12} strokeWidth={3} aria-hidden="true" />
            </Checkbox.Indicator>
          </Checkbox.Root>
          <div>
            <div className={styles.what}>{item.description}</div>
            <Who item={item} />
          </div>
          <span className={styles.due}>{shortDate(item.follow_up_date)}</span>
          <span className={styles.tagCell}>
            <DueTag overdue={item.is_overdue}>{relativeDue(item.days, item.is_overdue)}</DueTag>
          </span>
        </li>
      ))}
    </ul>
  );
}
