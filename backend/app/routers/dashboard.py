"""Every dashboard figure, each a SQL aggregate built from queries.py."""

from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, extract, func, select

from .. import clock, queries, schemas
from ..db import OPEN_STAGES, deals
from .common import many, read

router = APIRouter(tags=["dashboard"])

MONTHS = 6
RECENT = 10


def monthly(conn: Connection, today: date) -> list[dict]:
    """DASH-08, DASH-09: revenue won and deals won per month, last 6 months including this one."""
    first = clock.month_start(today, MONTHS - 1)
    after = clock.month_start(today, -1)
    # extract() rather than strftime(), which Postgres doesn't have
    year, month = extract("year", deals.c.close_date), extract("month", deals.c.close_date)
    rows = conn.execute(
        select(year, month, queries.total(deals.c.value), func.count())
        .where(
            deals.c.is_active.is_(True),
            deals.c.stage == "won",
            deals.c.close_date >= first,
            deals.c.close_date < after,
        )
        .group_by(year, month)
    ).all()
    by_month = {f"{int(r[0]):04d}-{int(r[1]):02d}": (int(r[2]), int(r[3])) for r in rows}
    result = []
    for back in range(MONTHS - 1, -1, -1):
        key = clock.month_start(today, back).strftime("%Y-%m")
        revenue, count = by_month.get(key, (0, 0))
        result.append(
            {"month": key, "revenue": revenue, "deals_won": count, "is_current": back == 0}
        )
    return result


def open_totals(conn: Connection, today: date) -> dict:
    """DASH-04, DASH-05: open pipeline value, open and late deal counts, expected revenue."""
    value, count, expected = conn.execute(
        select(
            queries.total(deals.c.value),
            func.count(),
            queries.total(queries.expected_revenue()),
        ).where(queries.is_open_deal())
    ).one()
    late = conn.execute(
        select(func.count()).select_from(deals).where(queries.is_late_deal(today))
    ).scalar_one()
    return {
        "open_pipeline_value": int(value),
        "open_deal_count": count,
        "late_deal_count": late,
        "expected_revenue": round(expected),
    }


def stages(conn: Connection) -> list[dict]:
    """DASH-07: open value and expected revenue split by stage."""
    rows = conn.execute(
        select(
            deals.c.stage,
            func.count(),
            queries.total(deals.c.value),
            queries.total(queries.expected_revenue()),
        )
        .where(queries.is_open_deal())
        .group_by(deals.c.stage)
    ).all()
    by_stage = {r[0]: r for r in rows}
    return [
        {
            "stage": stage,
            "count": by_stage[stage][1] if stage in by_stage else 0,
            "value": int(by_stage[stage][2]) if stage in by_stage else 0,
            "expected_revenue": round(by_stage[stage][3]) if stage in by_stage else 0,
        }
        for stage in OPEN_STAGES
    ]


def funnel(stage_figures: list[dict]) -> list[dict]:
    """DASH-10: value that reached each open stage (open deals at that stage or a later one)."""
    steps = []
    reached = 0
    for figure in reversed(stage_figures):
        reached += figure["value"]
        steps.append({"stage": figure["stage"], "count": figure["count"], "reached_value": reached})
    steps.reverse()
    for index, step in enumerate(steps):
        before = steps[index - 1]["reached_value"] if index else None
        step["carried_share"] = None if not before else step["reached_value"] / before
    return steps


def followups(conn: Connection, today: date) -> dict:
    """DASH-11, RULE-08: open follow-ups, overdue first then upcoming, soonest first."""
    overdue, upcoming = [], []
    for row in many(conn, queries.open_followups()):
        due = row["follow_up_date"]
        if due < today:
            overdue.append({**row, "is_overdue": True, "days": (today - due).days})
        else:
            upcoming.append({**row, "is_overdue": False, "days": (due - today).days})
    return {"overdue": overdue, "upcoming": upcoming}


def recent_activity(conn: Connection) -> list[dict]:
    """DASH-12: the latest 10 visible activities, stage changes included."""
    return many(conn, queries.visible_activities().limit(RECENT))


@router.get("/dashboard", response_model=schemas.Dashboard)
def dashboard(conn: Connection = Depends(read)):
    today = clock.today()
    months = monthly(conn, today)
    totals = open_totals(conn, today)
    stage_figures = stages(conn)
    follow = followups(conn, today)
    return {
        "today": today,
        "summary": {
            "overdue_followups": len(follow["overdue"]),
            "late_deals": totals["late_deal_count"],
        },
        "revenue_this_month": months[-1]["revenue"],
        "revenue_last_month": months[-2]["revenue"],
        "deals_won_this_month": months[-1]["deals_won"],
        "deals_won_last_month": months[-2]["deals_won"],
        **totals,
        "stages": stage_figures,
        "monthly": months,
        "funnel": funnel(stage_figures),
        "followups": follow,
        "recent_activity": recent_activity(conn),
    }


@router.get("/followups", response_model=schemas.FollowUps)
def list_followups(conn: Connection = Depends(read)):
    return followups(conn, clock.today())
