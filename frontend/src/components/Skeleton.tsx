import styles from "./States.module.css";

export function Skeleton({
  width = "100%",
  height = 14,
  style,
}: {
  width?: number | string;
  height?: number | string;
  style?: React.CSSProperties;
}) {
  return (
    <span className={styles.skeleton} style={{ width, height, ...style }} aria-hidden="true" />
  );
}

/** Grey blocks shaped like a table while it loads. */
export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" style={{ display: "grid", gap: 8, padding: "8px 0" }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={30} />
      ))}
    </div>
  );
}

export function PanelSkeleton({ height = 200 }: { height?: number }) {
  return (
    <div className="panel" role="status" aria-label="Loading">
      <Skeleton width={140} height={16} />
      <Skeleton height={height} style={{ marginTop: 14 }} />
    </div>
  );
}
