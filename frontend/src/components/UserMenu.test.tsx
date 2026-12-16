import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as auth from "../api/auth";
import { currentChoice, currentTheme, initTheme } from "../lib/theme";
import { UserMenu } from "./UserMenu";

const JO = { name: "Jo Smith", email: "jo@example.com" };

beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })),
  );
  initTheme();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

function renderMenu() {
  render(<UserMenu user={JO} />);
  return { user: userEvent.setup(), button: screen.getByRole("button") };
}

describe("UserMenu", () => {
  it("is a button with the initials, labelled with the name (APP-07, APP-08)", () => {
    const { button } = renderMenu();
    expect(button).toHaveAccessibleName("Account menu for Jo Smith");
    expect(button).toHaveAttribute("data-initials", "JS");
  });

  it("shows the name, email, three theme choices with the current one checked, and Sign out (APP-07)", async () => {
    const { user, button } = renderMenu();
    await user.click(button);
    const menu = await screen.findByRole("menu");
    expect(menu).toHaveTextContent(/^Jo Smithjo@example\.comTheme/);
    const choices = screen.getAllByRole("menuitemradio");
    expect(choices.map((c) => c.textContent)).toEqual(["Light", "Dark", "System"]);
    expect(screen.getByRole("menuitemradio", { name: "System" })).toBeChecked();
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
  });

  it("switches to Dark when it's picked (APP-04)", async () => {
    const { user, button } = renderMenu();
    await user.click(button);
    await user.click(await screen.findByRole("menuitemradio", { name: "Dark" }));
    expect(currentChoice()).toBe("dark");
    expect(currentTheme()).toBe("dark");
  });

  it("works by keyboard: open, move, pick, and Esc returns focus (APP-09)", async () => {
    const { user, button } = renderMenu();
    button.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    // Opening by keyboard puts focus on the first choice, Light
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(currentChoice()).toBe("dark");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await user.keyboard(" ");
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toBeChecked();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("signs out from Sign out (AUTH-07)", async () => {
    const signOut = vi.spyOn(auth, "signOut").mockResolvedValue();
    const { user, button } = renderMenu();
    await user.click(button);
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledOnce();
  });
});
