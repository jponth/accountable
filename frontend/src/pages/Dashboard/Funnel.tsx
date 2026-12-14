import type { FunnelStep } from "../../api/types";
import { money, moneyShort, share } from "../../lib/format";
import { stageInfo } from "../../lib/stages";
import styles from "./Dashboard.module.css";

const MAX_HEIGHT = 150;
const MIN_HEIGHT = 58;

/** Value that reached each open stage. Plain divs, so they stay sharp. */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const first = steps[0]?.reached_value ?? 0;
  return (
    <div className={styles.steps} role="list" aria-label="Sales funnel">
      {steps.map((step, index) => {
        const info = stageInfo(step.stage);
        const height =
          first > 0 ? Math.max(MIN_HEIGHT, (step.reached_value / first) * MAX_HEIGHT) : MIN_HEIGHT;
        return (
          <div key={step.stage} style={{ display: "contents" }}>
            {index > 0 && (
              <div className={styles.carry} aria-hidden="true" data-testid={`carry-${step.stage}`}>
                {step.carried_share === null ? "" : share(step.carried_share)}
                <br />→
              </div>
            )}
            <div
              className={styles.step}
              role="listitem"
              data-testid={`funnel-${step.stage}`}
              aria-label={`${info.label}: ${money(step.reached_value)} reached this stage, ${step.count} ${step.count === 1 ? "deal" : "deals"} here${
                step.carried_share !== null
                  ? `, ${share(step.carried_share)} of the stage before`
                  : ""
              }`}
            >
              <div
                className={styles.blockValue}
                data-testid={`funnel-value-${step.stage}`}
                style={{ "--block-height": `${height}px` } as React.CSSProperties}
              >
                {moneyShort(step.reached_value)}
              </div>
              <div
                className={styles.block}
                style={{ height, background: info.color }}
                aria-hidden="true"
              />
              <div className={styles.stepLabel}>{info.label}</div>
              <div className={styles.stepCount}>{step.count} here</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
