import { percent as formatPercent } from "../lib/format";
import styles from "./ProgressBar.module.css";

/** A percentage completed, as a figure and a small bar (LAY-09). The bar is for the eye;
 * the figure carries the value for screen readers. */
export function ProgressBar({ percent, aligned = true }: { percent: number; aligned?: boolean }) {
  return (
    <span className={styles.progress}>
      <span className={`num ${aligned ? styles.aligned : ""}`}>{formatPercent(percent)}</span>
      <span className={styles.track} aria-hidden="true">
        <span
          className={styles.fill}
          data-testid="progress-fill"
          style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }}
        />
      </span>
    </span>
  );
}
