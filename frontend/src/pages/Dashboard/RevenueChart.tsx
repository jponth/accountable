import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthFigure } from "../../api/types";
import { money, moneyShort, monthLabel } from "../../lib/format";
import { ChartTooltip } from "./ChartTooltip";
import { type ChartColors, axisTick, useChartColors } from "./chartTheme";
import styles from "./Dashboard.module.css";

type TickProps = {
  months: MonthFigure[];
  colors: ChartColors;
  x?: number;
  y?: number;
  payload?: { value: string; index: number };
};

/** A month label on the x axis, with "so far" under the current month. */
function MonthTick({ months, colors, x = 0, y = 0, payload }: TickProps) {
  const m = months[payload?.index ?? 0];
  return (
    <text x={x} y={y + 12} textAnchor="middle" style={axisTick(colors)} fill={colors.muted}>
      {monthLabel(m.month)}
      {m.is_current && (
        <tspan x={x} dy={12}>
          so far
        </tspan>
      )}
    </text>
  );
}

/** Revenue won per month. The current month isn't over, so its segment is dashed and reads "so far". */
export function RevenueChart({ months }: { months: MonthFigure[] }) {
  const colors = useChartColors();
  const last = months.length - 1;
  const data = months.map((m, i) => ({
    month: m.month,
    label: `${monthLabel(m.month)}${m.is_current ? " so far" : ""}`,
    revenue: m.revenue,
    // Solid line for complete months; a dashed one covering last month and this month.
    complete: i < last ? m.revenue : null,
    partial: i >= last - 1 ? m.revenue : null,
  }));

  const summary = months
    .map((m) => `${monthLabel(m.month)}${m.is_current ? " so far" : ""}: ${money(m.revenue)}`)
    .join(", ");

  return (
    <div
      className={styles.chart}
      role="img"
      aria-label={`Revenue won per month. ${summary}`}
      data-testid="revenue-chart"
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 24, bottom: 8, left: 0 }}>
          <CartesianGrid vertical={false} stroke={colors.grid} />
          <XAxis
            dataKey="month"
            tick={<MonthTick months={months} colors={colors} />}
            tickLine={false}
            axisLine={false}
            interval={0}
            height={36}
            padding={{ left: 12, right: 12 }}
          />
          <YAxis
            tickFormatter={(v: number) => moneyShort(v)}
            tick={axisTick(colors)}
            tickLine={false}
            axisLine={false}
            width={52}
            tickCount={3}
          />
          <Tooltip content={<ChartTooltip format={money} />} cursor={{ stroke: colors.grid }} />
          <Area
            type="linear"
            dataKey="revenue"
            stroke="none"
            fill={colors.primary}
            fillOpacity={0.1}
            isAnimationActive={false}
            activeDot={false}
          />
          <Line
            type="linear"
            dataKey="complete"
            stroke={colors.primary}
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: colors.primary, strokeWidth: 0 }}
            isAnimationActive={false}
            connectNulls={false}
          />
          <Line
            type="linear"
            dataKey="partial"
            stroke={colors.primary}
            strokeWidth={2.5}
            strokeDasharray="5 4"
            dot={{ r: 3.5, fill: colors.primary, strokeWidth: 0 }}
            isAnimationActive={false}
            connectNulls={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
