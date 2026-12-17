import {
  Building2,
  Columns3,
  Handshake,
  LayoutDashboard,
  PackageCheck,
  Plus,
  Users,
} from "lucide-react";
import { useState } from "react";
import { useSession } from "../api/auth";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { DealForm } from "../pages/Deals/DealForm";
import { GlobalSearch } from "./GlobalSearch";
import { LocalModeTag } from "./LocalModeTag";
import { UserMenu } from "./UserMenu";
import styles from "./TopBar.module.css";

const SECTIONS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/deals", label: "Deals", icon: Handshake, end: false },
  { to: "/deliveries", label: "Deliveries", icon: PackageCheck, end: false },
  { to: "/pipeline", label: "Pipeline", icon: Columns3, end: false },
];

export function TopBar() {
  const [newDeal, setNewDeal] = useState(false);
  const navigate = useNavigate();
  const { user } = useSession();
  return (
    <header className={styles.bar}>
      <div className={styles.brandRow}>
        <Link to="/" className={styles.brand} aria-label="Accountable, go to dashboard">
          Accountable<span className={styles.dot}>.</span>
        </Link>
        <LocalModeTag />
      </div>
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
      <button
        type="button"
        className={`btn btn-primary ${styles.newDeal}`}
        title="New deal"
        onClick={() => setNewDeal(true)}
      >
        <Plus size={15} aria-hidden="true" />
        <span className={styles.newDealLabel}>New deal</span>
      </button>
      {user && <UserMenu user={user} />}
      <DealForm
        open={newDeal}
        onOpenChange={setNewDeal}
        onSaved={(deal) => navigate(`/deals/${deal.id}`)}
      />
    </header>
  );
}
