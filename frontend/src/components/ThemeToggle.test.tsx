import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { ThemeToggle } from "./ThemeToggle";

const html = document.documentElement;

afterEach(() => {
  localStorage.clear();
  delete html.dataset.theme;
});

describe("ThemeToggle", () => {
  it("switches to dark mode and back, and remembers it (APP-04, APP-05)", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(html).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await user.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(html).not.toHaveAttribute("data-theme");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it.each(["{Enter}", " "])("works from the keyboard with %j (APP-04)", async (key) => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.tab();
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toHaveFocus();
    await user.keyboard(key);
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toHaveFocus();
    expect(html).toHaveAttribute("data-theme", "dark");
  });
});
