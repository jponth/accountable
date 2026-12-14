import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthFigure } from "../../api/types";
import { monthLabel } from "../../lib/format";
import { ChartTooltip } from "./ChartTooltip";
import { axisTick, chartFont, useChartColors } from "./chartTheme";
import styles from "./Dashboard.module.css";

const count = (n: number) => `${n} ${n === 1 ? "deal" : "deals"}`;

/** Deals won per month. The current month's bar is lighter, because it isn't over. */
export function DealsWonChart({ months }: { months: MonthFigure[] }) {
  const colors = useChartColors();
  const data = months.map((m) => ({
    month: m.month,
    label: `${monthLabel(m.month)}${m.is_current ? " so far" : ""}`,
    deals: m.deals_won,
    current: m.is_current,
  }));
  const summary = data.map((d) => `${d.label}: ${count(d.deals)}`).join(", ");
  return (
    <div
      className={styles.chart}
      role="img"
      aria-label={`Deals won per month. ${summary}`}
      data-testid="deals-won-chart"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 18, right: 4, bottom: 8, left: -16 }}>
          <CartesianGrid vertical={false} stroke={colors.grid} />
          <XAxis
            dataKey="month"
            tickFormatter={(m: string) => monthLabel(m)}
            tick={axisTick(colors)}
            tickLine={false}
            axisLine={false}
            height={36}
          />
          <YAxis
            allowDecimals={false}
            tick={axisTick(colors)}
            tickLine={false}
            axisLine={false}
            tickCount={3}
          />
          <Tooltip
            content={<ChartTooltip format={count} />}
            cursor={{ fill: colors.grid, fillOpacity: 0.6 }}
          />
          <Bar dataKey="deals" radius={[4, 4, 0, 0]} maxBarSize={30} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.month} fill={colors.info} fillOpacity={d.current ? 0.55 : 1} />
            ))}
            <LabelList
              dataKey="deals"
              position="top"
              style={{ fill: colors.ink, fontWeight: 600, fontSize: 10.5, fontFamily: chartFont }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
