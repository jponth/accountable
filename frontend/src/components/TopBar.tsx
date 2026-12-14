import { Building2, Columns3, Handshake, LayoutDashboard, Plus, Users } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { DealForm } from "../pages/Deals/DealForm";
import { GlobalSearch } from "./GlobalSearch";
import { ThemeToggle } from "./ThemeToggle";
import styles from "./TopBar.module.css";

const SECTIONS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/deals", label: "Deals", icon: Handshake, end: false },
  { to: "/pipeline", label: "Pipeline", icon: Columns3, end: false },
];

export function TopBar() {
  const [newDeal, setNewDeal] = useState(false);
  const navigate = useNavigate();
  return (
    <header className={styles.bar}>
      <Link to="/" className={styles.brand} aria-label="Accountable, go to dashboard">
        Accountable<span className={styles.dot}>.</span>
      </Link>
      <nav className={styles.nav} aria-label="Sections">
        {SECTIONS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `${styles.tab} ${isActive ? styles.active : ""}`}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <GlobalSearch />
      <button type="button" className="btn btn-primary" onClick={() => setNewDeal(true)}>
        <Plus size={15} aria-hidden="true" />
        New deal
      </button>
      <ThemeToggle className={styles.themeToggle} />
      <DealForm
        open={newDeal}
        onOpenChange={setNewDeal}
        onSaved={(deal) => navigate(`/deals/${deal.id}`)}
      />
    </header>
  );
}
