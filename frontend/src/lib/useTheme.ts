import { useSyncExternalStore } from "react";
import { currentChoice, currentTheme, setThemeChoice, subscribeToTheme } from "./theme";

/** The choice (Light, Dark or System), the mode it gives, and a way to choose. Every user
 * re-renders when either changes. */
export function useTheme() {
  const choice = useSyncExternalStore(subscribeToTheme, currentChoice);
  const theme = useSyncExternalStore(subscribeToTheme, currentTheme);
  return { choice, theme, setChoice: setThemeChoice };
}
