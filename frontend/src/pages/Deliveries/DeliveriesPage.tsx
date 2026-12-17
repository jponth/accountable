import { Plus, UserRound } from "lucide-react";
import { useState } from "react";
import { useDeliveries } from "../../api/deliveries";
import type { DeliveryRow } from "../../api/types";
import { DataTable, type RowAction } from "../../components/DataTable";
import { DeliveryUpdateDialog } from "../../components/DeliveryUpdateDialog";
import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { PageHeader } from "../../components/PageHeader";
import { ProjectManagerDialog } from "../../components/ProjectManagerDialog";
import { TableSkeleton } from "../../components/Skeleton";
import { deliveryColumns, StageNote } from "./columns";

const EMPTY_LINE = "No won deals to deliver yet";

/** DLV-05: no Deactivate, since a delivery is active when its deal is (decision 23). */
function actionsFor(
  row: DeliveryRow,
  open: (dialog: "manager" | "update", row: DeliveryRow) => void,
): RowAction[] {
  if (row.project_manager === null)
    return [
      {
        label: "Assign project manager",
        icon: <UserRound size={14} aria-hidden="true" />,
        onSelect: () => open("manager", row),
      },
    ];
  return [
    {
      label: "Change project manager",
      icon: <UserRound size={14} aria-hidden="true" />,
      onSelect: () => open("manager", row),
    },
    {
      label: "Add update",
      icon: <Plus size={14} aria-hidden="true" />,
      onSelect: () => open("update", row),
    },
  ];
}

/** DLV-01: one row per won deal. No "New" button: a delivery comes from a won deal (DLV-05). */
export function DeliveriesPage() {
  const deliveries = useDeliveries(true);
  const [dialog, setDialog] = useState<{ kind: "manager" | "update"; row: DeliveryRow } | null>(
    null,
  );
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <>
      <PageHeader title="Deliveries" />
      <section className="panel">
        {deliveries.isPending ? (
          <TableSkeleton />
        ) : deliveries.isError ? (
          <ErrorPanel message="Couldn't load deliveries." onRetry={() => deliveries.refetch()} />
        ) : deliveries.data.length === 0 ? (
          <EmptyState line={EMPTY_LINE} />
        ) : (
          <DataTable
            data={deliveries.data}
            columns={deliveryColumns}
            label="deliveries"
            hrefFor={(r) => `/deliveries/${r.id}`}
            rowActions={(r) => actionsFor(r, (kind, row) => setDialog({ kind, row }))}
            afterName={(r) => <StageNote row={r} />}
            emptyLine={EMPTY_LINE}
            initialSort={[
              { id: "status", desc: false },
              { id: "name", desc: false },
            ]}
          />
        )}
      </section>
      {dialog && (
        <>
          <ProjectManagerDialog
            dealId={dialog.row.id}
            current={dialog.row.project_manager}
            open={dialog.kind === "manager"}
            onOpenChange={close}
          />
          <DeliveryUpdateDialog
            dealId={dialog.row.id}
            open={dialog.kind === "update"}
            onOpenChange={close}
          />
        </>
      )}
    </>
  );
}
