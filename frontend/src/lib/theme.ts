export type Theme = "light" | "dark";

/** Also read by the inline script in index.html, which sets the mode before the page draws. */
export const THEME_STORAGE_KEY = "accountable-theme";

const listeners = new Set<() => void>();

/** The remembered mode. Anything but "dark", or storage the browser blocks, means light. */
export function storedTheme(): Theme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function applyTheme(theme: Theme) {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
}

/** Applies the remembered mode. index.html already did, so this only matters without it. */
export function initTheme() {
  applyTheme(storedTheme());
}

export function setTheme(theme: Theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage is blocked: the mode still applies for this visit
  }
  listeners.forEach((listener) => listener());
}

export function subscribeToTheme(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
