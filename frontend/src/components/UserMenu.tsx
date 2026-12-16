import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { signOut } from "../api/auth";
import type { User } from "../api/types";
import { initials } from "../lib/initials";
import type { ThemeChoice } from "../lib/theme";
import { useTheme } from "../lib/useTheme";
import styles from "./UserMenu.module.css";

const THEMES: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/** APP-07, APP-08, APP-09, LAY-08: who is signed in, the theme, and signing out. Radix gives
 * the keyboard: Enter or Space opens, arrows move, Enter picks, Esc closes. */
export function UserMenu({ user }: { user: Pick<User, "name" | "email"> }) {
  const { choice, setChoice } = useTheme();
  return (
    <Menu.Root modal={false}>
      {/* The initials are drawn like an avatar picture (CSS content), so the button's name is
          only the label APP-07 gives it, and axe's label-in-name check holds. */}
      <Menu.Trigger
        className={styles.button}
        aria-label={`Account menu for ${user.name}`}
        data-initials={initials(user.name)}
      />
      {/* No portal: the menu stays inside the top bar's landmark, for screen readers and axe */}
      <Menu.Content className={styles.menu} align="end" sideOffset={6}>
        <div className={styles.person}>
          <p className={styles.name}>{user.name}</p>
          <p className={styles.email}>{user.email}</p>
        </div>
        <Menu.Label className={styles.label}>Theme</Menu.Label>
        <Menu.RadioGroup
          value={choice}
          onValueChange={(value) => setChoice(value as ThemeChoice)}
          className={styles.group}
        >
          {THEMES.map(({ value, label, icon: Icon }) => (
            <Menu.RadioItem key={value} value={value} className={styles.item}>
              <Icon size={15} aria-hidden="true" />
              <span className={styles.itemLabel}>{label}</span>
              <Menu.ItemIndicator className={styles.check}>
                <Check size={15} aria-hidden="true" />
              </Menu.ItemIndicator>
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
        <Menu.Item className={styles.item} onSelect={() => void signOut()}>
          <LogOut size={15} aria-hidden="true" />
          Sign out
        </Menu.Item>
      </Menu.Content>
    </Menu.Root>
  );
}
