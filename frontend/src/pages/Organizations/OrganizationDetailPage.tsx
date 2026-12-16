import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { useSetContactActive } from "../../api/contacts";
import { useSetDealActive } from "../../api/deals";
import { useOrganization, useSetOrganizationActive } from "../../api/organizations";
import type { Contact, Deal } from "../../api/types";
import { AddedBy } from "../../components/AddedBy";
import { DataTable } from "../../components/DataTable";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Fact } from "../../components/Fact";
import { InactivePill } from "../../components/InactivePill";
import layout from "../../components/Layout.module.css";
import { PanelSkeleton } from "../../components/Skeleton";
import { useDeactivation } from "../../components/useDeactivation";
import { money } from "../../lib/format";
import { ContactForm } from "../Contacts/ContactForm";
import { contactColumns } from "../Contacts/columns";
import { DealForm } from "../Deals/DealForm";
import { dealColumns } from "../Deals/columns";
import { cascadeMessage } from "./cascade";
import { OrganizationForm } from "./OrganizationForm";

const orgContactColumns = contactColumns.filter(
  (c) => (c as { accessorKey?: string }).accessorKey !== "organization_name",
);
const orgDealColumns = dealColumns.filter(
  (c) =>
    !["organization_name", "probability", "expected_revenue"].includes(
      (c as { accessorKey?: string }).accessorKey ?? "",
    ),
);

export function OrganizationDetailPage() {
  const id = Number(useParams().id);
  const organization = useOrganization(id);
  const setOrgActive = useSetOrganizationActive();
  const setContactActive = useSetContactActive();
  const setDealActive = useSetDealActive();
  const [editing, setEditing] = useState(false);
  const [newContact, setNewContact] = useState(false);
  const [newDeal, setNewDeal] = useState(false);
  const [editContact, setEditContact] = useState<Contact | null>(null);
  const [editDeal, setEditDeal] = useState<Deal | null>(null);

  const orgDeactivation = useDeactivation({
    kind: "organization",
    describe: (o) => cascadeMessage(o.id),
    setActive: setOrgActive.mutateAsync,
  });
  const contactDeactivation = useDeactivation<Contact>({
    kind: "contact",
    describe: () => null,
    setActive: setContactActive.mutateAsync,
  });
  const dealDeactivation = useDeactivation<Deal>({
    kind: "deal",
    describe: () => null,
    setActive: setDealActive.mutateAsync,
  });

  if (organization.isPending) return <PanelSkeleton height={260} />;
  if (organization.isError)
    return (
      <ErrorPanel
        message="Couldn't load this organization."
        onRetry={() => organization.refetch()}
      />
    );
  const org = organization.data;

  return (
    <div className={layout.page}>
      <section className={`panel ${layout.headerPanel}`}>
        <div>
          <p className={layout.kicker}>Organization</p>
          <div className={layout.titleRow}>
            <h1>{org.name}</h1>
            {!org.is_active && <InactivePill />}
          </div>
          <AddedBy record={org} />
          <div className={layout.facts}>
            <Fact label="Industry" value={org.industry ?? "Not set"} />
            <Fact label="Contacts" value={String(org.contact_count)} num />
            <Fact label="Open deals" value={String(org.open_deal_count)} num />
            <Fact label="Open pipeline" value={money(org.open_pipeline_value)} num />
          </div>
        </div>
        <div className={layout.actions}>
          {org.is_active ? (
            <>
              <button type="button" className="btn" onClick={() => setEditing(true)}>
                <Pencil size={14} aria-hidden="true" />
                Edit
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => orgDeactivation.request(org)}
              >
                <Archive size={14} aria-hidden="true" />
                Deactivate
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setNewDeal(true)}>
                <Plus size={14} aria-hidden="true" />
                New deal
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => orgDeactivation.reactivate(org)}>
              <RotateCcw size={14} aria-hidden="true" />
              Reactivate
            </button>
          )}
        </div>
      </section>

      <div className={layout.columns}>
        <section className="panel">
          <div className="panel-head">
            <h2>Details</h2>
          </div>
          <dl className={layout.details}>
            <dt>Website</dt>
            <dd>
              {org.website ? (
                <a href={org.website} target="_blank" rel="noreferrer">
                  {org.website.replace(/^https?:\/\//, "")}
                </a>
              ) : (
                <span className="muted">Not set</span>
              )}
            </dd>
            <dt>Industry</dt>
            <dd>{org.industry ?? <span className="muted">Not set</span>}</dd>
            <dt>Notes</dt>
            <dd className={layout.notes}>{org.notes ?? <span className="muted">None</span>}</dd>
          </dl>
        </section>
        <div className={layout.stack}>
          <section className="panel">
            <div className="panel-head">
              <h2>Contacts</h2>
              {org.is_active && (
                <button type="button" className="btn btn-quiet" onClick={() => setNewContact(true)}>
                  <Plus size={14} aria-hidden="true" />
                  Add contact
                </button>
              )}
            </div>
            <DataTable
              data={org.contacts}
              columns={orgContactColumns}
              label={`contacts at ${org.name}`}
              searchable={false}
              hrefFor={(c) => `/contacts/${c.id}`}
              onEdit={setEditContact}
              onDeactivate={contactDeactivation.request}
              onReactivate={contactDeactivation.reactivate}
              emptyLine="No contacts here yet"
            />
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Deals</h2>
            </div>
            <DataTable
              data={org.deals}
              columns={orgDealColumns}
              label={`deals with ${org.name}`}
              searchable={false}
              hrefFor={(d) => `/deals/${d.id}`}
              onEdit={setEditDeal}
              onDeactivate={dealDeactivation.request}
              onReactivate={dealDeactivation.reactivate}
              emptyLine="No deals with them yet"
            />
          </section>
        </div>
      </div>

      <OrganizationForm open={editing} onOpenChange={setEditing} organization={org} />
      <ContactForm open={newContact} onOpenChange={setNewContact} organizationId={org.id} />
      <ContactForm
        open={editContact !== null}
        onOpenChange={(o) => !o && setEditContact(null)}
        contact={editContact ?? undefined}
      />
      <DealForm open={newDeal} onOpenChange={setNewDeal} organizationId={org.id} />
      <DealForm
        open={editDeal !== null}
        onOpenChange={(o) => !o && setEditDeal(null)}
        deal={editDeal ?? undefined}
      />
      {orgDeactivation.dialog}
      {contactDeactivation.dialog}
      {dealDeactivation.dialog}
    </div>
  );
}
