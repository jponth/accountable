import * as Switch from "@radix-ui/react-switch";
import { Plus, UserRound } from "lucide-react";
import { useId, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useDelivery, useSetDeliveryUpdateActive } from "../../api/deliveries";
import type { DeliveryDetail, DeliveryUpdate } from "../../api/types";
import { AddedBy } from "../../components/AddedBy";
import tableStyles from "../../components/DataTable.module.css";
import { DeliveryStatusPill } from "../../components/DeliveryStatusPill";
import { DeliveryUpdateDialog } from "../../components/DeliveryUpdateDialog";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Fact } from "../../components/Fact";
import { InactivePill } from "../../components/InactivePill";
import layout from "../../components/Layout.module.css";
import { ProjectManagerDialog } from "../../components/ProjectManagerDialog";
import { PanelSkeleton } from "../../components/Skeleton";
import { StageBadge } from "../../components/StageBadge";
import { useDeactivation } from "../../components/useDeactivation";
import { date, money } from "../../lib/format";
import { StageNote } from "./columns";
import styles from "./Deliveries.module.css";
import { UpdateList } from "./UpdateList";

type Named = DeliveryUpdate & { name: string };
const named = (update: DeliveryUpdate): Named => ({
  ...update,
  name: `The ${update.stage} update`,
});

/** AUTH-10: once a project manager is assigned, who added the delivery and who changed it. */
function DeliveryWho({ delivery }: { delivery: DeliveryDetail }) {
  const { created_at, updated_at, created_by_name, updated_by_name } = delivery;
  if (!created_at || !updated_at || !created_by_name || !updated_by_name) return null;
  return <AddedBy record={{ created_at, updated_at, created_by_name, updated_by_name }} />;
}

function Details({ delivery: d }: { delivery: DeliveryDetail }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Details</h2>
      </div>
      <dl className={layout.details}>
        <dt>Deal</dt>
        <dd>
          <Link to={`/deals/${d.id}`}>{d.name}</Link>
        </dd>
        <dt>Organization</dt>
        <dd>
          <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
        </dd>
        <dt>Main contact</dt>
        <dd>
          {d.contact_id ? (
            <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link>
          ) : (
            <span className="muted">None</span>
          )}
        </dd>
        <dt>Deal stage</dt>
        <dd>
          <StageBadge stage={d.deal_stage} />
        </dd>
        <dt>Value</dt>
        <dd className="num">{money(d.value)}</dd>
        <dt>Close date</dt>
        <dd className="num">{d.close_date ? date(d.close_date) : "Not set"}</dd>
      </dl>
    </section>
  );
}

/** DLV-08, LAY-09: one deal's delivery. */
export function DeliveryDetailPage() {
  const dealId = Number(useParams().dealId);
  const delivery = useDelivery(dealId);
  const setActive = useSetDeliveryUpdateActive();
  const switchId = useId();
  const [showInactive, setShowInactive] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<DeliveryUpdate | null>(null);
  const deactivation = useDeactivation<Named>({
    kind: "update",
    describe: () => null,
    setActive: setActive.mutateAsync,
  });

  if (delivery.isPending) return <PanelSkeleton height={260} />;
  if (delivery.isError)
    return <ErrorPanel message="Couldn't load this delivery." onRetry={() => delivery.refetch()} />;
  const d = delivery.data;
  const hasManager = d.project_manager !== null;
  const updates = d.updates.filter((u) => showInactive || u.is_active);

  return (
    <div className={layout.page}>
      <section className={`panel ${layout.headerPanel}`}>
        <div>
          <p className={layout.kicker}>Delivery</p>
          <div className={layout.titleRow}>
            <h1>{d.name}</h1>
            <DeliveryStatusPill status={d.status} />
            <StageNote row={d} />
            {!d.is_active && <InactivePill />}
          </div>
          <DeliveryWho delivery={d} />
          <div className={layout.facts}>
            <Fact
              label="Project manager"
              value={d.project_manager ?? <span className="muted">No project manager yet</span>}
            />
          </div>
        </div>
        {d.is_active && (
          <div className={layout.actions}>
            <button type="button" className="btn" onClick={() => setAssigning(true)}>
              <UserRound size={14} aria-hidden="true" />
              {hasManager ? "Change project manager" : "Assign project manager"}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!hasManager}
              onClick={() => setAdding(true)}
            >
              <Plus size={14} aria-hidden="true" />
              Add update
            </button>
          </div>
        )}
      </section>

      <div className={layout.columns}>
        <Details delivery={d} />
        <section className="panel">
          <div className={`panel-head ${styles.updatesHead}`}>
            <h2>Updates</h2>
            {hasManager && (
              <label className={tableStyles.switchLabel} htmlFor={switchId}>
                <Switch.Root
                  id={switchId}
                  className={tableStyles.switch}
                  checked={showInactive}
                  onCheckedChange={setShowInactive}
                >
                  <Switch.Thumb className={tableStyles.thumb} />
                </Switch.Root>
                Show inactive
              </label>
            )}
          </div>
          {!hasManager ? (
            <p className={styles.waiting}>Assign a project manager to add updates.</p>
          ) : updates.length === 0 ? (
            <p className={styles.waiting}>No updates yet.</p>
          ) : (
            <UpdateList
              updates={updates}
              canChange={d.is_active}
              onEdit={setEditing}
              onDeactivate={(u) => deactivation.request(named(u))}
              onReactivate={(u) => deactivation.reactivate(named(u))}
            />
          )}
        </section>
      </div>

      <ProjectManagerDialog
        dealId={dealId}
        current={d.project_manager}
        open={assigning}
        onOpenChange={setAssigning}
      />
      <DeliveryUpdateDialog dealId={dealId} open={adding} onOpenChange={setAdding} />
      <DeliveryUpdateDialog
        dealId={dealId}
        update={editing ?? undefined}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      {deactivation.dialog}
    </div>
  );
}
