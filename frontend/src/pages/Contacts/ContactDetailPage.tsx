import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useSetActivityActive } from "../../api/activities";
import { useContact, useSetContactActive } from "../../api/contacts";
import type { Activity } from "../../api/types";
import { AddedBy } from "../../components/AddedBy";
import { ActivityDialog } from "../../components/ActivityDialog";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Fact } from "../../components/Fact";
import { InactivePill } from "../../components/InactivePill";
import layout from "../../components/Layout.module.css";
import { LateBadge } from "../../components/LateBadge";
import { PanelSkeleton } from "../../components/Skeleton";
import { StageBadge } from "../../components/StageBadge";
import { StatusPill } from "../../components/StatusPill";
import { Timeline, TYPE_LABEL } from "../../components/Timeline";
import { useDeactivation } from "../../components/useDeactivation";
import { money } from "../../lib/format";
import { ContactForm } from "./ContactForm";

export function ContactDetailPage() {
  const id = Number(useParams().id);
  const contact = useContact(id);
  const setActive = useSetContactActive();
  const setActivityActive = useSetActivityActive();
  const [editing, setEditing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [editActivity, setEditActivity] = useState<Activity | null>(null);
  const deactivation = useDeactivation({
    kind: "contact",
    describe: () => null,
    setActive: setActive.mutateAsync,
  });
  const activityDeactivation = useDeactivation<Activity & { name: string }>({
    kind: "activity",
    describe: () => null,
    setActive: setActivityActive.mutateAsync,
  });

  if (contact.isPending) return <PanelSkeleton height={260} />;
  if (contact.isError)
    return <ErrorPanel message="Couldn't load this contact." onRetry={() => contact.refetch()} />;
  const c = contact.data;
  const logButton = (
    <button type="button" className="btn btn-primary" onClick={() => setLogging(true)}>
      <Plus size={14} aria-hidden="true" />
      Log activity
    </button>
  );

  return (
    <div className={layout.page}>
      <section className={`panel ${layout.headerPanel}`}>
        <div>
          <p className={layout.kicker}>Contact</p>
          <div className={layout.titleRow}>
            <h1>{c.name}</h1>
            <StatusPill status={c.status} />
            {!c.is_active && <InactivePill />}
          </div>
          <AddedBy record={c} />
          <div className={layout.facts}>
            <Fact
              label="Organization"
              value={
                c.organization_id ? (
                  <>
                    <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>
                    {c.organization_is_active === false && (
                      <>
                        {" "}
                        <InactivePill />
                      </>
                    )}
                  </>
                ) : (
                  "None"
                )
              }
            />
            <Fact label="Job title" value={c.job_title ?? "Not set"} />
            <Fact
              label="Email"
              value={c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : "Not set"}
            />
            <Fact label="Phone" value={c.phone ?? "Not set"} num={Boolean(c.phone)} />
          </div>
        </div>
        <div className={layout.actions}>
          {c.is_active ? (
            <>
              <button type="button" className="btn" onClick={() => setEditing(true)}>
                <Pencil size={14} aria-hidden="true" />
                Edit
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => deactivation.request(c)}
              >
                <Archive size={14} aria-hidden="true" />
                Deactivate
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => deactivation.reactivate(c)}>
              <RotateCcw size={14} aria-hidden="true" />
              Reactivate
            </button>
          )}
        </div>
      </section>

      <div className={layout.columns}>
        <div className={layout.stack}>
          <section className="panel">
            <div className="panel-head">
              <h2>Deals</h2>
              <span className="muted small">As main contact</span>
            </div>
            {c.deals.length === 0 ? (
              <p className="muted">No deals yet.</p>
            ) : (
              <ul className={layout.linkList}>
                {c.deals.map((d) => (
                  <li key={d.id}>
                    <div>
                      <Link to={`/deals/${d.id}`}>{d.name}</Link>
                      {!d.is_active && (
                        <>
                          {" "}
                          <InactivePill />
                        </>
                      )}
                      <div className={layout.linkSub}>
                        <span className="num">{money(d.value)}</span>
                        {d.is_late && (
                          <>
                            {" "}
                            <LateBadge />
                          </>
                        )}
                      </div>
                    </div>
                    <StageBadge stage={d.stage} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <section className="panel">
          <div className="panel-head">
            <h2>Timeline</h2>
            {c.is_active && logButton}
          </div>
          <Timeline
            activities={c.timeline}
            context="contact"
            onEdit={setEditActivity}
            onDeactivate={(a) =>
              activityDeactivation.request({
                ...a,
                name: `This ${TYPE_LABEL[a.type].toLowerCase()}`,
              })
            }
            emptyAction={c.is_active ? logButton : undefined}
          />
        </section>
      </div>

      <ContactForm open={editing} onOpenChange={setEditing} contact={c} />
      <ActivityDialog open={logging} onOpenChange={setLogging} contactId={c.id} />
      <ActivityDialog
        open={editActivity !== null}
        onOpenChange={(o) => !o && setEditActivity(null)}
        activity={editActivity ?? undefined}
      />
      {deactivation.dialog}
      {activityDeactivation.dialog}
    </div>
  );
}
