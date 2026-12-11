import styles from "./Dashboard.module.css";

type Payload = { value?: number | null; payload?: { month: string; label: string } };

/** Small dark tooltip with the full amount. */
export function ChartTooltip({
  active,
  payload,
  format,
}: {
  active?: boolean;
  payload?: Payload[];
  format: (value: number) => string;
}) {
  const point = payload?.find((p) => p.value !== null && p.value !== undefined);
  if (!active || !point?.payload) return null;
  return (
    <div className={styles.tooltip}>
      {point.payload.label}: <b>{format(point.value as number)}</b>
    </div>
  );
}
