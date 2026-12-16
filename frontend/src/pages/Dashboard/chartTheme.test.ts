import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setThemeChoice } from "../../lib/theme";
import { useChartColors } from "./chartTheme";

// jsdom doesn't apply our stylesheets, so the tokens are set on <html> by hand
const html = document.documentElement;

function setTokens(tokens: Record<string, string>) {
  for (const [name, value] of Object.entries(tokens)) html.style.setProperty(name, value);
}

const lightTokens = {
  "--primary": "#06d6a0",
  "--info": "#118ab2",
  "--ink": "#073b4c",
  "--ink-muted": "#4f6a75",
  "--grid": "#edf1f2",
};

afterEach(() => {
  html.removeAttribute("style");
  delete html.dataset.theme;
  localStorage.clear();
});

describe("useChartColors", () => {
  it("reads the chart colors from the tokens (COL-04)", () => {
    setTokens(lightTokens);
    const { result } = renderHook(() => useChartColors());
    expect(result.current).toEqual({
      primary: "#06d6a0",
      info: "#118ab2",
      ink: "#073b4c",
      muted: "#4f6a75",
      grid: "#edf1f2",
    });
  });

  it("reads them again when the mode changes (COL-07)", () => {
    setTokens(lightTokens);
    const { result } = renderHook(() => useChartColors());
    setTokens({ "--ink": "#cdd8db", "--ink-muted": "#93a9b1", "--grid": "#1a333c" });
    act(() => setThemeChoice("dark"));
    expect(result.current).toMatchObject({
      primary: "#06d6a0",
      ink: "#cdd8db",
      muted: "#93a9b1",
      grid: "#1a333c",
    });
  });
});
