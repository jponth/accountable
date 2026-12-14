import * as Tooltip from "@radix-ui/react-tooltip";
import { Line, LineChart, ResponsiveContainer } from "recharts";
import type { Dashboard, StageFigure } from "../../api/types";
import { money, moneyShort, monthLabel } from "../../lib/format";
import { stageInfo } from "../../lib/stages";
import { useChartColors } from "./chartTheme";
import styles from "./Dashboard.module.css";

function Sparkline({ values, color, label }: { values: number[]; color: string; label: string }) {
  const data = values.map((v) => ({ v }));
  return (
    <div style={{ width: 96, height: 36 }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
          <Line
            type="linear"
            dataKey="v"
            stroke={color}
            strokeWidth={2}
            isAnimationActive={false}
            dot={(props: { cx?: number; cy?: number; index?: number }) =>
              props.index === values.length - 1 ? (
                <circle key="last" cx={props.cx} cy={props.cy} r={3} fill={color} />
              ) : (
                <g key={props.index} />
              )
            }
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** A thin bar split by stage, for figures with no history to draw. */
function StageSplit({
  stages,
  pick,
  label,
}: {
  stages: StageFigure[];
  pick: (s: StageFigure) => number;
  label: string;
}) {
  const total = stages.reduce((sum, s) => sum + pick(s), 0);
  const description = stages.map((s) => `${stageInfo(s.stage).label} ${money(pick(s))}`).join(", ");
  return (
    <div className={styles.split} role="img" aria-label={`${label} by stage: ${description}`}>
      <div className={styles.splitBar}>
        {stages.map((s) => (
          <span
            key={s.stage}
            style={{
              flex: total ? pick(s) / total : 1,
              background: stageInfo(s.stage).color,
              minWidth: pick(s) ? 3 : 0,
            }}
          />
        ))}
      </div>
      <div className={styles.splitKey} aria-hidden="true">
        <span>New</span>
        <span>Neg.</span>
      </div>
    </div>
  );
}

function Figure({ short, full, testId }: { short: string; full: string; testId: string }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          className={`${styles.tileValue} ${styles.figureButton}`}
          data-testid={testId}
          // Starts with the visible text, so voice control users can say what they see
          aria-label={`${short} (${full})`}
        >
          {short}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className={styles.tooltip} sideOffset={4}>
          <b>{full}</b>
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function change(current: number, previous: number) {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function FigureStrip({ data }: { data: Dashboard }) {
  const lastMonth = monthLabel(data.monthly[data.monthly.length - 2].month);
  const revenueChange = change(data.revenue_this_month, data.revenue_last_month);
  const colors = useChartColors();
  return (
    <section className={`panel ${styles.strip}`} aria-label="Key figures">
      <div className={styles.tile}>
        <div>
          <div className={styles.tileLabel}>Revenue won this month</div>
          <Figure
            short={moneyShort(data.revenue_this_month)}
            full={money(data.revenue_this_month)}
            testId="tile-revenue"
          />
          <div className={styles.tileNote}>
            {revenueChange !== null && (
              <span className={revenueChange >= 0 ? styles.up : styles.down}>
                {revenueChange >= 0 ? "+" : ""}
                {revenueChange}%{" "}
              </span>
            )}
            vs all of {lastMonth}
          </div>
        </div>
        <Sparkline
          values={data.monthly.map((m) => m.revenue)}
          color={colors.primary}
          label="Revenue won, last 6 months"
        />
      </div>
      <div className={styles.tile}>
        <div>
          <div className={styles.tileLabel}>Open pipeline</div>
          <Figure
            short={moneyShort(data.open_pipeline_value)}
            full={money(data.open_pipeline_value)}
            testId="tile-pipeline"
          />
          <div className={styles.tileNote} data-testid="tile-pipeline-note">
            {data.open_deal_count} open deals, {data.late_deal_count} late
          </div>
        </div>
        <StageSplit stages={data.stages} pick={(s) => s.value} label="Open pipeline" />
      </div>
      <div className={styles.tile}>
        <div>
          <div className={styles.tileLabel}>Expected revenue</div>
          <Figure
            short={moneyShort(data.expected_revenue)}
            full={money(data.expected_revenue)}
            testId="tile-expected"
          />
          <div className={styles.tileNote}>Value times probability</div>
        </div>
        <StageSplit
          stages={data.stages}
          pick={(s) => s.expected_revenue}
          label="Expected revenue"
        />
      </div>
      <div className={styles.tile}>
        <div>
          <div className={styles.tileLabel}>Deals won this month</div>
          <span className={styles.tileValue} data-testid="tile-deals-won">
            {data.deals_won_this_month}
          </span>
          <div className={styles.tileNote}>
            {data.deals_won_last_month} in {lastMonth}
          </div>
        </div>
        <Sparkline
          values={data.monthly.map((m) => m.deals_won)}
          color={colors.ink}
          label="Deals won, last 6 months"
        />
      </div>
    </section>
  );
}
