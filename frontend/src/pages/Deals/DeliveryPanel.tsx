import { Plus, UserRound } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useDelivery } from "../../api/deliveries";
import type { DealDetail } from "../../api/types";
import { DeliveryStatusPill } from "../../components/DeliveryStatusPill";
import { DeliveryUpdateDialog } from "../../components/DeliveryUpdateDialog";
import layout from "../../components/Layout.module.css";
import { ProgressBar } from "../../components/ProgressBar";
import { ProjectManagerDialog } from "../../components/ProjectManagerDialog";
import { date } from "../../lib/format";
import styles from "./Deals.module.css";

/** DEAL-04: the deal's delivery. Only asked for on a Won deal or one with a delivery
 * (RULE-17): the API answers 404 for any other deal, which the browser logs as an error. */
export function DeliveryPanel({
  deal,
}: {
  deal: Pick<DealDetail, "id" | "stage" | "has_delivery">;
}) {
  const dealId = deal.id;
  const delivery = useDelivery(dealId, { enabled: deal.stage === "won" || deal.has_delivery });
  const [assigning, setAssigning] = useState(false);
  const [adding, setAdding] = useState(false);
  if (!delivery.data) return null;
  const d = delivery.data;
  const hasManager = d.project_manager !== null;

  return (
    <section className="panel" aria-labelledby="delivery-heading">
      <div className="panel-head">
        <h2 id="delivery-heading">Delivery</h2>
        <DeliveryStatusPill status={d.status} />
      </div>
      <dl className={layout.details}>
        <dt>Project manager</dt>
        <dd>{d.project_manager ?? <span className="muted">No project manager yet</span>}</dd>
        {d.latest_stage !== null && d.latest_percent !== null && (
          <>
            <dt>Latest update</dt>
            <dd>
              {d.latest_stage}
              <div className={styles.latest}>
                <ProgressBar percent={d.latest_percent} aligned={false} />
                <span className="num muted">{date(d.latest_reported_on)}</span>
              </div>
            </dd>
          </>
        )}
      </dl>
      <div className={styles.deliveryFoot}>
        <Link to={`/deliveries/${dealId}`}>Open delivery</Link>
        {d.is_active && (
          <div className={styles.deliveryActions}>
            <button type="button" className="btn" onClick={() => setAssigning(true)}>
              <UserRound size={14} aria-hidden="true" />
              {hasManager ? "Change project manager" : "Assign project manager"}
            </button>
            {hasManager && (
              <button type="button" className="btn" onClick={() => setAdding(true)}>
                <Plus size={14} aria-hidden="true" />
                Add update
              </button>
            )}
          </div>
        )}
      </div>
      <ProjectManagerDialog
        dealId={dealId}
        current={d.project_manager}
        open={assigning}
        onOpenChange={setAssigning}
      />
      <DeliveryUpdateDialog dealId={dealId} open={adding} onOpenChange={setAdding} />
    </section>
  );
}
