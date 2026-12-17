import type { DeliveryRow } from "../../api/types";
import type { Column } from "../../components/DataTable";
import { DeliveryStatusPill } from "../../components/DeliveryStatusPill";
import { ProgressBar } from "../../components/ProgressBar";
import { DELIVERY_STATUS_LABEL, statusRank } from "../../lib/deliveryStatus";
import { date, percent } from "../../lib/format";
import { stageInfo } from "../../lib/stages";
import styles from "./Deliveries.module.css";

/** DLV-03: "Now in Negotiation" beside a deal that has left Won. */
export function StageNote({ row }: { row: Pick<DeliveryRow, "deal_stage"> }) {
  if (row.deal_stage === "won") return null;
  return <span className={styles.stageNote}>Now in {stageInfo(row.deal_stage).label}</span>;
}

/** DLV-01, DLV-02, DLV-04: every column is searched as the table shows it. */
export const deliveryColumns: Column<DeliveryRow>[] = [
  { accessorKey: "name", header: "Deal", meta: { text: true } },
  {
    id: "status",
    accessorFn: (r) => DELIVERY_STATUS_LABEL[r.status],
    header: "Status",
    meta: { text: true },
    sortingFn: (a, b) => statusRank(a.original.status) - statusRank(b.original.status),
    cell: ({ row }) => <DeliveryStatusPill status={row.original.status} />,
  },
  {
    accessorKey: "project_manager",
    header: "Project manager",
    meta: { text: true },
    sortUndefined: "last",
    cell: (c) => c.getValue() ?? "",
  },
  {
    accessorKey: "latest_stage",
    header: "Stage",
    meta: { text: true },
    sortUndefined: "last",
    cell: (c) => c.getValue() ?? "",
  },
  {
    accessorKey: "latest_percent",
    header: "Completed",
    sortUndefined: "last",
    meta: {
      searchValue: (r) => (r.latest_percent === null ? "" : percent(r.latest_percent)),
    },
    cell: ({ row }) =>
      row.original.latest_percent === null ? null : (
        <ProgressBar percent={row.original.latest_percent} />
      ),
  },
  {
    accessorKey: "latest_reported_on",
    header: "Date reported",
    sortUndefined: "last",
    meta: { searchValue: (r) => date(r.latest_reported_on) },
    cell: ({ row }) => <span className="num">{date(row.original.latest_reported_on)}</span>,
  },
];
