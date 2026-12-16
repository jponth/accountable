import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  THEME_STORAGE_KEY,
  currentChoice,
  currentTheme,
  initTheme,
  setThemeChoice,
  storedChoice,
} from "./theme";

const html = document.documentElement;

/** A device whose light or dark setting the test can change. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<() => void>();
  const media = {
    get matches() {
      return dark;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => media),
  );
  return {
    switchTo(nowDark: boolean) {
      dark = nowDark;
      listeners.forEach((listener) => listener());
    },
    listening: () => listeners.size,
  };
}

beforeEach(() => {
  fakeDevice(false);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  delete html.dataset.theme;
});

describe("theme", () => {
  it("is System with nothing stored (APP-03, decision 14)", () => {
    initTheme();
    expect(storedChoice()).toBe("system");
    expect(currentChoice()).toBe("system");
  });

  it("on System, follows the device, and its change, without a reload (APP-04)", () => {
    const device = fakeDevice(true);
    initTheme();
    expect(currentTheme()).toBe("dark");
    device.switchTo(false);
    expect(currentTheme()).toBe("light");
    expect(html).not.toHaveAttribute("data-theme");
    device.switchTo(true);
    expect(html).toHaveAttribute("data-theme", "dark");
  });

  it.each(["dark", "light"] as const)(
    "keeps a stored %s from before System existed (decision 14)",
    (stored) => {
      fakeDevice(stored === "light");
      localStorage.setItem(THEME_STORAGE_KEY, stored);
      initTheme();
      expect(currentChoice()).toBe(stored);
      expect(currentTheme()).toBe(stored);
    },
  );

  it.each(["DARK", "midnight", ""])("treats %j as System (APP-03)", (value) => {
    localStorage.setItem(THEME_STORAGE_KEY, value);
    expect(storedChoice()).toBe("system");
  });

  it("stores the choice and stops following the device off System (APP-05, decision 12)", () => {
    const device = fakeDevice(false);
    initTheme();
    setThemeChoice("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(html).toHaveAttribute("data-theme", "dark");
    expect(device.listening()).toBe(0);
    device.switchTo(false);
    expect(currentTheme()).toBe("dark");
    setThemeChoice("system");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
    expect(currentTheme()).toBe("light");
    expect(device.listening()).toBe(1);
  });

  it("still works when storage is blocked (APP-03, decision 12)", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    initTheme();
    expect(currentChoice()).toBe("system");
    expect(() => setThemeChoice("dark")).not.toThrow();
    expect(currentTheme()).toBe("dark");
  });

  it("is light on a browser with no matchMedia", () => {
    vi.stubGlobal("matchMedia", undefined);
    initTheme();
    expect(currentTheme()).toBe("light");
  });
});
