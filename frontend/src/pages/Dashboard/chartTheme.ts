import { useSyncExternalStore } from "react";
import { type Theme, currentTheme, subscribeToTheme } from "../../lib/theme";

/** The tokens charts draw with. Recharts writes SVG attributes, which can't read CSS variables. */
const CHART_TOKENS = {
  primary: "--primary",
  info: "--info",
  ink: "--ink",
  muted: "--ink-muted",
  grid: "--grid",
} as const;

export type ChartColors = Record<keyof typeof CHART_TOKENS, string>;

export const chartFont = '"JetBrains Mono", ui-monospace, monospace';

function readChartColors(): ChartColors {
  const style = getComputedStyle(document.documentElement);
  const entries = Object.entries(CHART_TOKENS).map(([name, token]) => [
    name,
    style.getPropertyValue(token).trim(),
  ]);
  return Object.fromEntries(entries) as ChartColors;
}

// React needs the same object back until something changes, so the colors are kept per mode
let lastRead: { theme: Theme; colors: ChartColors } | null = null;

function chartColorsSnapshot(): ChartColors {
  const theme = currentTheme();
  if (lastRead?.theme !== theme) lastRead = { theme, colors: readChartColors() };
  return lastRead.colors;
}

/** Chart colors from the tokens, read again whenever the mode changes. */
export function useChartColors(): ChartColors {
  return useSyncExternalStore(subscribeToTheme, chartColorsSnapshot);
}

export function axisTick(colors: ChartColors) {
  return { fill: colors.muted, fontSize: 10.5, fontFamily: chartFont };
}
