import styles from "./Badges.module.css";

export function InactivePill() {
  return <span className={`${styles.pill} ${styles.inactive}`}>Inactive</span>;
}
