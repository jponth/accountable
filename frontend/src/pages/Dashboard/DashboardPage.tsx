import { useDashboard, useMarkFollowUpDone } from "../../api/dashboard";
import { ErrorPanel } from "../../components/ErrorPanel";
import { PanelSkeleton, Skeleton } from "../../components/Skeleton";
import { longDate } from "../../lib/format";
import styles from "./Dashboard.module.css";
import { DealsWonChart } from "./DealsWonChart";
import { FigureStrip } from "./FigureStrip";
import { FollowUps } from "./FollowUps";
import { Funnel } from "./Funnel";
import { RecentActivity } from "./RecentActivity";
import { RevenueChart } from "./RevenueChart";

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function DashboardPage() {
  const dashboard = useDashboard();
  const markDone = useMarkFollowUpDone();

  if (dashboard.isError)
    return (
      <ErrorPanel message="Couldn't load the dashboard." onRetry={() => dashboard.refetch()} />
    );

  if (dashboard.isPending) {
    return (
      <div className={styles.page} role="status" aria-label="Loading">
        <div className={styles.greet}>
          <Skeleton width={320} height={38} />
          <Skeleton width={260} height={14} />
        </div>
        <div className={`panel ${styles.strip}`}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={112} />
          ))}
        </div>
        <div className={styles.row3}>
          <PanelSkeleton height={220} />
          <PanelSkeleton height={220} />
          <PanelSkeleton height={220} />
        </div>
        <div className={styles.row4}>
          <PanelSkeleton height={240} />
          <PanelSkeleton height={240} />
        </div>
      </div>
    );
  }

  const d = dashboard.data;
  const { overdue_followups: overdue, late_deals: late } = d.summary;

  return (
    <div className={styles.page}>
      <div className={styles.greet}>
        <h1 className={styles.date}>{longDate(d.today)}</h1>
        <p className={styles.summary} data-testid="summary">
          {plural(overdue, "follow-up", "follow-ups")} overdue, {plural(late, "deal", "deals")}{" "}
          running late
        </p>
      </div>
      <FigureStrip data={d} />
      <div className={styles.row3}>
        <section className="panel">
          <div className="panel-head">
            <h2>Revenue won</h2>
            <span className={styles.hint}>Last 6 months</span>
          </div>
          <RevenueChart months={d.monthly} />
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Deals won</h2>
            <span className={styles.hint}>Last 6 months</span>
          </div>
          <DealsWonChart months={d.monthly} />
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Sales funnel</h2>
            <span className={styles.hint}>Open value reaching each stage</span>
          </div>
          <Funnel steps={d.funnel} />
        </section>
      </div>
      <div className={styles.row4}>
        <section className="panel">
          <div className="panel-head">
            <h2>Follow-ups</h2>
            <span className={styles.hint}>Overdue first</span>
          </div>
          <FollowUps followups={d.followups} onDone={markDone.mutateAsync} />
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Recent activity</h2>
            <span className={styles.hint}>Latest 10</span>
          </div>
          <RecentActivity activities={d.recent_activity} today={d.today} />
        </section>
      </div>
    </div>
  );
}
