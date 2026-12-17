import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useSetActivityActive } from "../../api/activities";
import { useDeal, useSetDealActive } from "../../api/deals";
import type { Activity } from "../../api/types";
import { AddedBy } from "../../components/AddedBy";
import { ActivityDialog } from "../../components/ActivityDialog";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Fact } from "../../components/Fact";
import { InactivePill } from "../../components/InactivePill";
import layout from "../../components/Layout.module.css";
import { PanelSkeleton } from "../../components/Skeleton";
import { StageBadge } from "../../components/StageBadge";
import { StatusPill } from "../../components/StatusPill";
import { Timeline, TYPE_LABEL } from "../../components/Timeline";
import { useDeactivation } from "../../components/useDeactivation";
import { money, percent } from "../../lib/format";
import { CloseDate } from "./columns";
import { DealForm } from "./DealForm";
import { DeliveryPanel } from "./DeliveryPanel";

export function DealDetailPage() {
  const id = Number(useParams().id);
  const deal = useDeal(id);
  const setActive = useSetDealActive();
  const setActivityActive = useSetActivityActive();
  const [editing, setEditing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [editActivity, setEditActivity] = useState<Activity | null>(null);
  const deactivation = useDeactivation({
    kind: "deal",
    describe: () => null,
    setActive: setActive.mutateAsync,
  });
  const activityDeactivation = useDeactivation<Activity & { name: string }>({
    kind: "activity",
    describe: () => null,
    setActive: setActivityActive.mutateAsync,
  });

  if (deal.isPending) return <PanelSkeleton height={260} />;
  if (deal.isError)
    return <ErrorPanel message="Couldn't load this deal." onRetry={() => deal.refetch()} />;
  const d = deal.data;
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
          <p className={layout.kicker}>Deal</p>
          <div className={layout.titleRow}>
            <h1>{d.name}</h1>
            <StageBadge stage={d.stage} />
            {!d.is_active && <InactivePill />}
          </div>
          <AddedBy record={d} />
          <div className={layout.facts}>
            <Fact label="Value" value={money(d.value)} num />
            <Fact label="Probability" value={percent(d.probability)} num />
            <Fact label="Expected revenue" value={money(d.expected_revenue)} num />
            <Fact label="Close date" value={d.close_date ? <CloseDate deal={d} /> : "Not set"} />
          </div>
        </div>
        <div className={layout.actions}>
          {d.is_active ? (
            <>
              <button type="button" className="btn" onClick={() => setEditing(true)}>
                <Pencil size={14} aria-hidden="true" />
                Edit
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => deactivation.request(d)}
              >
                <Archive size={14} aria-hidden="true" />
                Deactivate
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => deactivation.reactivate(d)}>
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
              <h2>Details</h2>
            </div>
            <dl className={layout.details}>
              <dt>Organization</dt>
              <dd>
                <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
                {!d.organization_is_active && (
                  <>
                    {" "}
                    <InactivePill />
                  </>
                )}
              </dd>
              <dt>Main contact</dt>
              <dd>
                {d.contact_id ? (
                  <>
                    <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link>{" "}
                    {d.contact_status && <StatusPill status={d.contact_status} />}
                    {d.contact_is_active === false && (
                      <>
                        {" "}
                        <InactivePill />
                      </>
                    )}
                  </>
                ) : (
                  <span className="muted">None</span>
                )}
              </dd>
              <dt>Stage</dt>
              <dd>
                <StageBadge stage={d.stage} />
              </dd>
              <dt>Value</dt>
              <dd className="num">{money(d.value)}</dd>
              <dt>Probability</dt>
              <dd className="num">{percent(d.probability)}</dd>
              <dt>Close date</dt>
              <dd>
                {d.close_date ? <CloseDate deal={d} /> : <span className="muted">Not set</span>}
              </dd>
            </dl>
          </section>
          <DeliveryPanel deal={d} />
        </div>
        <section className="panel">
          <div className="panel-head">
            <h2>Timeline</h2>
            {d.is_active && logButton}
          </div>
          <Timeline
            activities={d.timeline}
            context="deal"
            onEdit={setEditActivity}
            onDeactivate={(a) =>
              activityDeactivation.request({
                ...a,
                name: `This ${TYPE_LABEL[a.type].toLowerCase()}`,
              })
            }
            emptyAction={d.is_active ? logButton : undefined}
          />
        </section>
      </div>

      <DealForm open={editing} onOpenChange={setEditing} deal={d} />
      <ActivityDialog open={logging} onOpenChange={setLogging} dealId={d.id} />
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
