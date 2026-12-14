import { afterEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY, currentTheme, initTheme, setTheme, storedTheme } from "./theme";

const html = document.documentElement;

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete html.dataset.theme;
});

describe("theme", () => {
  it("is light with nothing stored (APP-03)", () => {
    initTheme();
    expect(storedTheme()).toBe("light");
    expect(currentTheme()).toBe("light");
    expect(html).not.toHaveAttribute("data-theme");
  });

  it("is dark when dark is stored (APP-03, APP-05)", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    initTheme();
    expect(currentTheme()).toBe("dark");
    expect(html).toHaveAttribute("data-theme", "dark");
  });

  it.each(["light", "DARK", "midnight", ""])("is light when %j is stored (APP-03)", (value) => {
    localStorage.setItem(THEME_STORAGE_KEY, value);
    initTheme();
    expect(currentTheme()).toBe("light");
  });

  it("stores the mode and sets or removes data-theme (APP-05)", () => {
    setTheme("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(html).toHaveAttribute("data-theme", "dark");
    setTheme("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(html).not.toHaveAttribute("data-theme");
  });

  it("falls back to light, and still switches, when storage throws (APP-03)", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    initTheme();
    expect(currentTheme()).toBe("light");
    expect(() => setTheme("dark")).not.toThrow();
    expect(currentTheme()).toBe("dark");
  });
});
