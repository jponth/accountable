import type { Deal } from "../../api/types";
import type { Column } from "../../components/DataTable";
import { LateBadge } from "../../components/LateBadge";
import { StageBadge } from "../../components/StageBadge";
import { date, money, percent } from "../../lib/format";
import { STAGES, stageInfo } from "../../lib/stages";
import styles from "./Deals.module.css";

const stageOrder = Object.fromEntries(STAGES.map((s, i) => [s.key, i]));

export function CloseDate({ deal }: { deal: Pick<Deal, "close_date" | "is_late"> }) {
  if (!deal.close_date) return null;
  return (
    <span className={styles.close}>
      <span className={`num ${deal.is_late ? styles.late : ""}`}>{date(deal.close_date)}</span>
      {deal.is_late && <LateBadge />}
    </span>
  );
}

export const dealColumns: Column<Deal>[] = [
  { accessorKey: "name", header: "Name", meta: { text: true } },
  { accessorKey: "organization_name", header: "Organization", meta: { text: true } },
  {
    accessorKey: "contact_name",
    header: "Main contact",
    meta: { text: true },
    cell: (c) => c.getValue() ?? "",
  },
  {
    id: "stage",
    accessorFn: (d) => stageInfo(d.stage).label,
    header: "Stage",
    meta: { text: true },
    sortingFn: (a, b) => stageOrder[a.original.stage] - stageOrder[b.original.stage],
    cell: ({ row }) => <StageBadge stage={row.original.stage} />,
  },
  {
    accessorKey: "value",
    header: "Value",
    meta: { align: "right" },
    cell: (c) => money(c.getValue() as number),
  },
  {
    accessorKey: "probability",
    header: "Probability",
    meta: { align: "right" },
    cell: (c) => percent(c.getValue() as number),
  },
  {
    accessorKey: "expected_revenue",
    header: "Expected",
    meta: { align: "right" },
    cell: (c) => money(c.getValue() as number),
  },
  {
    accessorKey: "close_date",
    header: "Close date",
    sortUndefined: "last",
    cell: ({ row }) => <CloseDate deal={row.original} />,
  },
];
