/** The mode the app draws in (APP-03, APP-04, APP-05, decisions 12 and 14). The browser keeps
 * the choice: Light, Dark or System. System, the default, follows the device's setting. */

export type Theme = "light" | "dark";
export type ThemeChoice = Theme | "system";

/** Also read by the inline script in index.html, which sets the mode before the page draws. */
export const THEME_STORAGE_KEY = "accountable-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

const listeners = new Set<() => void>();
let choice: ThemeChoice = "system";
let stopFollowingDevice: (() => void) | null = null;

/** The remembered choice. Nothing stored, anything unknown, or blocked storage means System.
 * A "light" or "dark" stored before System existed is kept (decision 14). */
export function storedChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function deviceTheme(): Theme {
  return typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches
    ? "dark"
    : "light";
}

/** Light or dark, with System worked out from the device. */
export function resolvedTheme(themeChoice: ThemeChoice = choice): Theme {
  return themeChoice === "system" ? deviceTheme() : themeChoice;
}

/** The mode on screen now. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function currentChoice(): ThemeChoice {
  return choice;
}

function notify() {
  listeners.forEach((listener) => listener());
}

function apply() {
  if (resolvedTheme() === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  notify();
}

/** On System, the app switches when the device does, without a reload (APP-04). */
function followDevice(follow: boolean) {
  stopFollowingDevice?.();
  stopFollowingDevice = null;
  if (!follow || typeof window.matchMedia !== "function") return;
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", apply);
  stopFollowingDevice = () => media.removeEventListener("change", apply);
}

function choose(themeChoice: ThemeChoice) {
  choice = themeChoice;
  followDevice(themeChoice === "system");
  apply();
}

/** Applies the remembered choice. index.html already set the mode, so this only matters
 * without it, and to start following the device on System. */
export function initTheme() {
  choose(storedChoice());
}

export function setThemeChoice(themeChoice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, themeChoice);
  } catch {
    // Storage is blocked: the choice still applies for this visit
  }
  choose(themeChoice);
}

export function subscribeToTheme(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
