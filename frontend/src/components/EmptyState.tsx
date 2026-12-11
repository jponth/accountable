import styles from "./States.module.css";

export function EmptyState({ line, action }: { line: string; action?: React.ReactNode }) {
  return (
    <div className={styles.empty}>
      <p className={styles.emptyLine}>{line}</p>
      {action}
    </div>
  );
}
