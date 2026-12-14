import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useOrganizations, useSetOrganizationActive } from "../../api/organizations";
import type { Organization } from "../../api/types";
import { type Column, DataTable } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { PageHeader } from "../../components/PageHeader";
import { TableSkeleton } from "../../components/Skeleton";
import { useDeactivation } from "../../components/useDeactivation";
import { money } from "../../lib/format";
import { cascadeMessage } from "./cascade";
import { OrganizationForm } from "./OrganizationForm";

const columns: Column<Organization>[] = [
  { accessorKey: "name", header: "Name", meta: { text: true } },
  {
    accessorKey: "industry",
    header: "Industry",
    meta: { text: true },
    cell: (c) => c.getValue() ?? "",
  },
  {
    accessorKey: "website",
    header: "Website",
    meta: { text: true },
    cell: ({ getValue }) => {
      const url = getValue() as string | null;
      return url ? (
        <a href={url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
          {url.replace(/^https?:\/\//, "")}
        </a>
      ) : null;
    },
  },
  { accessorKey: "contact_count", header: "Contacts", meta: { align: "right" } },
  { accessorKey: "open_deal_count", header: "Open deals", meta: { align: "right" } },
  {
    accessorKey: "open_pipeline_value",
    header: "Open pipeline",
    meta: { align: "right" },
    cell: (c) => money(c.getValue() as number),
  },
];

export function OrganizationsPage() {
  const navigate = useNavigate();
  const organizations = useOrganizations(true);
  const setActive = useSetOrganizationActive();
  const [editing, setEditing] = useState<Organization | null>(null);
  const [creating, setCreating] = useState(false);
  const deactivation = useDeactivation<Organization>({
    kind: "organization",
    describe: (org) => cascadeMessage(org.id),
    setActive: setActive.mutateAsync,
  });

  const newButton = (
    <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
      <Plus size={15} aria-hidden="true" />
      New organization
    </button>
  );

  return (
    <>
      <PageHeader title="Organizations" actions={newButton} />
      <section className="panel">
        {organizations.isPending ? (
          <TableSkeleton />
        ) : organizations.isError ? (
          <ErrorPanel
            message="Couldn't load organizations."
            onRetry={() => organizations.refetch()}
          />
        ) : organizations.data.length === 0 ? (
          <EmptyState line="No organizations yet" action={newButton} />
        ) : (
          <DataTable
            data={organizations.data}
            columns={columns}
            label="organizations"
            hrefFor={(o) => `/organizations/${o.id}`}
            onEdit={setEditing}
            onDeactivate={deactivation.request}
            onReactivate={deactivation.reactivate}
            initialSort={[{ id: "name", desc: false }]}
          />
        )}
      </section>
      <OrganizationForm
        open={creating}
        onOpenChange={setCreating}
        onSaved={(o) => navigate(`/organizations/${o.id}`)}
      />
      <OrganizationForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        organization={editing ?? undefined}
      />
      {deactivation.dialog}
    </>
  );
}
