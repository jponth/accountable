import { shortDate } from "../lib/format";
import styles from "./AddedBy.module.css";

type Who = {
  created_by_name: string;
  updated_by_name: string;
  created_at: string;
  updated_at: string;
};

/** AUTH-10, LAY-05: "Added by Jo Smith, Dec 3 · Changed by Sam Lee, Dec 14". The second
 * part only once someone has changed it since it was added. */
export function AddedBy({ record }: { record: Who }) {
  // Times are to the second, so someone else's change in the same second still counts
  const changed =
    record.updated_at !== record.created_at || record.updated_by_name !== record.created_by_name;
  return (
    <p className={styles.line}>
      Added by {record.created_by_name},{" "}
      <span className="num">{shortDate(record.created_at.slice(0, 10))}</span>
      {changed && (
        <>
          {" · "}Changed by {record.updated_by_name},{" "}
          <span className="num">{shortDate(record.updated_at.slice(0, 10))}</span>
        </>
      )}
    </p>
  );
}
