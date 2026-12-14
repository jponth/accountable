import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDeals, useSetDealActive } from "../../api/deals";
import type { Deal } from "../../api/types";
import { DataTable } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { PageHeader } from "../../components/PageHeader";
import { TableSkeleton } from "../../components/Skeleton";
import { useDeactivation } from "../../components/useDeactivation";
import { dealColumns } from "./columns";
import { DealForm } from "./DealForm";

export function DealsPage() {
  const navigate = useNavigate();
  const deals = useDeals(true);
  const setActive = useSetDealActive();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const deactivation = useDeactivation<Deal>({
    kind: "deal",
    describe: () => null,
    setActive: setActive.mutateAsync,
  });

  const newButton = (
    <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
      <Plus size={15} aria-hidden="true" />
      New deal
    </button>
  );

  return (
    <>
      <PageHeader title="Deals" actions={newButton} />
      <section className="panel">
        {deals.isPending ? (
          <TableSkeleton />
        ) : deals.isError ? (
          <ErrorPanel message="Couldn't load deals." onRetry={() => deals.refetch()} />
        ) : deals.data.length === 0 ? (
          <EmptyState line="No deals yet" action={newButton} />
        ) : (
          <DataTable
            data={deals.data}
            columns={dealColumns}
            label="deals"
            hrefFor={(d) => `/deals/${d.id}`}
            onEdit={setEditing}
            onDeactivate={deactivation.request}
            onReactivate={deactivation.reactivate}
            initialSort={[{ id: "name", desc: false }]}
          />
        )}
      </section>
      <DealForm
        open={creating}
        onOpenChange={setCreating}
        onSaved={(d) => navigate(`/deals/${d.id}`)}
      />
      <DealForm
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        deal={editing ?? undefined}
      />
      {deactivation.dialog}
    </>
  );
}
