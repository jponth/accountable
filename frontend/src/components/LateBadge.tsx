import styles from "./Badges.module.css";

export function LateBadge() {
  return <span className={`${styles.tag} ${styles.late}`}>Late</span>;
}

export function DueTag({ overdue, children }: { overdue: boolean; children: React.ReactNode }) {
  return (
    <span className={`${styles.tag} ${overdue ? styles.overdue : styles.upcoming}`}>
      {children}
    </span>
  );
}
