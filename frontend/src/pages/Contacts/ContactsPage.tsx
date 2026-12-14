import * as ToggleGroup from "@radix-ui/react-toggle-group";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useContacts, useSetContactActive } from "../../api/contacts";
import type { Contact, ContactStatus } from "../../api/types";
import { DataTable } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { PageHeader } from "../../components/PageHeader";
import { TableSkeleton } from "../../components/Skeleton";
import { useDeactivation } from "../../components/useDeactivation";
import { contactColumns } from "./columns";
import { ContactForm } from "./ContactForm";
import styles from "./Contacts.module.css";

const FILTERS: { value: "all" | ContactStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "lead", label: "Lead" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customer" },
];

export function ContactsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = (FILTERS.find((f) => f.value === params.get("status"))?.value ?? "all") as
    "all" | ContactStatus;
  const contacts = useContacts(true);
  const setActive = useSetContactActive();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const deactivation = useDeactivation<Contact>({
    kind: "contact",
    describe: () => null,
    setActive: setActive.mutateAsync,
  });

  const rows = (contacts.data ?? []).filter((c) => status === "all" || c.status === status);

  const filter = (
    <ToggleGroup.Root
      type="single"
      className={styles.filter}
      value={status}
      aria-label="Filter by status"
      onValueChange={(value) => {
        if (!value) return;
        setParams(value === "all" ? {} : { status: value }, { replace: true });
      }}
    >
      {FILTERS.map((f) => (
        <ToggleGroup.Item key={f.value} value={f.value} className={styles.filterItem}>
          {f.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );

  const newButton = (
    <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
      <Plus size={15} aria-hidden="true" />
      New contact
    </button>
  );

  return (
    <>
      <PageHeader title="Contacts" actions={newButton} />
      <section className="panel">
        {contacts.isPending ? (
          <TableSkeleton />
        ) : contacts.isError ? (
          <ErrorPanel message="Couldn't load contacts." onRetry={() => contacts.refetch()} />
        ) : contacts.data.length === 0 ? (
          <EmptyState line="No contacts yet" action={newButton} />
        ) : (
          <DataTable
            data={rows}
            columns={contactColumns}
            label="contacts"
            filters={filter}
            hrefFor={(c) => `/contacts/${c.id}`}
            onEdit={setEditing}
            onDeactivate={deactivation.request}
            onReactivate={deactivation.reactivate}
            initialSort={[{ id: "name", desc: false }]}
            emptyLine="No contacts with this status"
          />
        )}
      </section>
      <ContactForm
        open={creating}
        onOpenChange={setCreating}
        onSaved={(c) => navigate(`/contacts/${c.id}`)}
      />
      <ContactForm
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        contact={editing ?? undefined}
      />
      {deactivation.dialog}
    </>
  );
}
