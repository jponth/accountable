import type { Stage } from "../api/types";
import { stageInfo } from "../lib/stages";
import styles from "./Badges.module.css";

export function StageBadge({ stage }: { stage: Stage }) {
  const info = stageInfo(stage);
  return (
    <span className={`${styles.pill} ${styles.stage}`}>
      <span className={styles.dot} style={{ background: info.color }} aria-hidden="true" />
      {info.label}
    </span>
  );
}
