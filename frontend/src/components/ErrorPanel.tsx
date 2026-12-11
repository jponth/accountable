import styles from "./States.module.css";

export function ErrorPanel({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className={styles.error} role="alert">
      <span>{message ?? "Something went wrong loading this."}</span>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
