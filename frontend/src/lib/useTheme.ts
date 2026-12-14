import { useCallback, useSyncExternalStore } from "react";
import { currentTheme, setTheme, subscribeToTheme } from "./theme";

/** The current mode, and a toggle. Every user re-renders when the mode changes. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribeToTheme, currentTheme);
  const toggleTheme = useCallback(() => setTheme(theme === "dark" ? "light" : "dark"), [theme]);
  return { theme, toggleTheme };
}
