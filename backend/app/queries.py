"""Read definitions several routers share, each written once.

"Open", "late", "expected revenue", "open follow-up", "which activities show" and a
delivery's status live here.
A router that needs one imports it and never writes its own filter."""

from datetime import date

from sqlalchemy import (
    BigInteger,
    ColumnElement,
    Select,
    Table,
    and_,
    case,
    cast,
    func,
    or_,
    select,
)

from . import clock
from .db import (
    OPEN_STAGES,
    STARTING_DELIVERY_STAGES,
    activities,
    contacts,
    deals,
    deliveries,
    delivery_stages,
    delivery_updates,
    organizations,
    stage_key,
    users,
)


def is_open_deal() -> ColumnElement[bool]:
    """RULE-05: any active deal not in Won or Lost."""
    return and_(deals.c.is_active.is_(True), deals.c.stage.in_(OPEN_STAGES))


def is_late_deal(today: date | None = None) -> ColumnElement[bool]:
    """RULE-06: an open deal whose close date is before today."""
    return and_(
        is_open_deal(),
        deals.c.close_date.is_not(None),
        deals.c.close_date < (today or clock.today()),
    )


def late_flag(today: date | None = None) -> ColumnElement[bool]:
    return case((is_late_deal(today), True), else_=False)


def expected_revenue() -> ColumnElement[float]:
    """RULE-07, per deal: value times probability. Sum it, then round once at the end.
    Widened first: on Postgres two integers multiply as a 32-bit integer, which a billion-dollar
    deal at 75% overflows."""
    return cast(deals.c.value, BigInteger) * deals.c.probability / 100.0


def total(expr: ColumnElement) -> ColumnElement:
    return func.coalesce(func.sum(expr), 0)


def with_people(query: Select, table: Table) -> Select:
    """AUTH-10, AUTH-11: add the names of who added the record and who last changed it."""
    added = users.alias(f"{table.name}_added_by")
    changed = users.alias(f"{table.name}_changed_by")
    return (
        query.add_columns(
            added.c.name.label("created_by_name"), changed.c.name.label("updated_by_name")
        )
        .join(added, table.c.created_by == added.c.id)
        .join(changed, table.c.updated_by == changed.c.id)
    )


_contact = contacts.alias("activity_contact")
_deal = deals.alias("activity_deal")


def is_visible_activity() -> ColumnElement[bool]:
    """RULE-13, RULE-15: active, and every record it links to is active."""
    return and_(
        activities.c.is_active.is_(True),
        or_(activities.c.contact_id.is_(None), _contact.c.is_active.is_(True)),
        or_(activities.c.deal_id.is_(None), _deal.c.is_active.is_(True)),
    )


def is_overdue_followup(today: date | None = None) -> ColumnElement[bool]:
    """RULE-08: an active activity's follow-up that isn't done and is due before today."""
    return and_(
        activities.c.is_active.is_(True),
        activities.c.follow_up_date.is_not(None),
        activities.c.follow_up_done.is_(False),
        activities.c.follow_up_date < (today or clock.today()),
    )


def activity_select(include_inactive: bool = False, today: date | None = None) -> Select:
    """Activities with the names of the contact and deal they link to, and whether the
    follow-up is overdue. Visible ones only, unless include_inactive."""
    query = select(
        activities,
        _contact.c.name.label("contact_name"),
        _deal.c.name.label("deal_name"),
        case((is_overdue_followup(today), True), else_=False).label("follow_up_overdue"),
    ).select_from(
        activities.outerjoin(_contact, activities.c.contact_id == _contact.c.id).outerjoin(
            _deal, activities.c.deal_id == _deal.c.id
        )
    )
    if not include_inactive:
        query = query.where(is_visible_activity())
    return with_people(query, activities)


def visible_activities() -> Select:
    return activity_select().order_by(activities.c.occurred_at.desc(), activities.c.id.desc())


def open_followups() -> Select:
    """RULE-08: a visible activity with a follow-up date that isn't done. Soonest first."""
    return (
        activity_select()
        .where(activities.c.follow_up_date.is_not(None), activities.c.follow_up_done.is_(False))
        .order_by(activities.c.follow_up_date, activities.c.id)
    )


def deal_select(today: date | None = None) -> Select:
    """Deals with organization and contact names, expected revenue and the late flag."""
    org = organizations.alias("deal_org")
    contact = contacts.alias("deal_contact")
    query = select(
        deals,
        org.c.name.label("organization_name"),
        org.c.is_active.label("organization_is_active"),
        contact.c.name.label("contact_name"),
        expected_revenue().label("expected_revenue"),
        late_flag(today).label("is_late"),
    ).select_from(
        deals.join(org, deals.c.organization_id == org.c.id).outerjoin(
            contact, deals.c.contact_id == contact.c.id
        )
    )
    return with_people(query, deals)


def contact_select() -> Select:
    """Contacts with their organization's name."""
    org = organizations.alias("contact_org")
    query = select(
        contacts,
        org.c.name.label("organization_name"),
        org.c.is_active.label("organization_is_active"),
    ).select_from(contacts.outerjoin(org, contacts.c.organization_id == org.c.id))
    return with_people(query, contacts)


def organization_select() -> Select:
    """Organizations with active contact count, open deal count and open pipeline value,
    each from one grouped query."""
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n"))
        .where(contacts.c.is_active.is_(True))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    deal_stats = (
        select(
            deals.c.organization_id,
            func.count().label("n"),
            func.sum(deals.c.value).label("value"),
        )
        .where(is_open_deal())
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = select(
        organizations,
        func.coalesce(contact_counts.c.n, 0).label("contact_count"),
        func.coalesce(deal_stats.c.n, 0).label("open_deal_count"),
        func.coalesce(deal_stats.c.value, 0).label("open_pipeline_value"),
    ).select_from(
        organizations.outerjoin(
            contact_counts, contact_counts.c.organization_id == organizations.c.id
        ).outerjoin(deal_stats, deal_stats.c.organization_id == organizations.c.id)
    )
    return with_people(query, organizations)


# ---------------------------------------------------------------- deliveries

_latest = delivery_updates.alias("latest_update")
_latest_stage = delivery_stages.alias("latest_stage")


def _latest_update_id() -> ColumnElement[int]:
    """RULE-19: the delivery's last active update, by date reported, then by when it was
    added. A correlated subquery, which reads the same on SQLite and Postgres."""
    rows = delivery_updates.c
    return (
        select(rows.id)
        .where(rows.delivery_id == deliveries.c.id, rows.is_active.is_(True))
        .order_by(rows.reported_on.desc(), rows.id.desc())
        .limit(1)
        .correlate(deliveries)
        .scalar_subquery()
    )


def delivery_status() -> ColumnElement[str]:
    """RULE-18, decision 22: never stored."""
    return case(
        (deliveries.c.id.is_(None), "not_started"),
        (_latest.c.id.is_(None), "started"),
        (_latest.c.percent_complete >= 100, "completed"),
        else_="work_in_progress",
    )


def has_delivery_row() -> ColumnElement[bool]:
    """RULE-17, leaving out whether the deal is active: Won, or it has a delivery."""
    return or_(deals.c.stage == "won", deliveries.c.id.is_not(None))


def _delivery_columns() -> list:
    return [
        deals.c.id,
        deals.c.name,
        deals.c.is_active,
        deals.c.stage.label("deal_stage"),
        deliveries.c.id.label("delivery_id"),
        deliveries.c.project_manager,
        delivery_status().label("status"),
        _latest_stage.c.name.label("latest_stage"),
        _latest.c.percent_complete.label("latest_percent"),
        _latest.c.reported_on.label("latest_reported_on"),
    ]


def _with_delivery():
    """Each deal with its delivery, if any, and that delivery's latest active update."""
    return (
        deals.outerjoin(deliveries, deliveries.c.deal_id == deals.c.id)
        .outerjoin(_latest, _latest.c.id == _latest_update_id())
        .outerjoin(_latest_stage, _latest_stage.c.id == _latest.c.delivery_stage_id)
    )


def delivery_rows(include_inactive: bool = False) -> Select:
    """One row per deal from RULE-17, with its delivery, latest update and status."""
    query = select(*_delivery_columns()).select_from(_with_delivery()).where(has_delivery_row())
    if not include_inactive:
        query = query.where(deals.c.is_active.is_(True))
    return query


def delivery_detail(deal_id: int) -> Select:
    """DLV-08: one deal's row, active or not, with the deal's links and who added and last
    changed the delivery (empty until a project manager is assigned)."""
    org = organizations.alias("delivery_org")
    contact = contacts.alias("delivery_contact")
    added = users.alias("delivery_added_by")
    changed = users.alias("delivery_changed_by")
    return (
        select(
            *_delivery_columns(),
            deals.c.organization_id,
            org.c.name.label("organization_name"),
            deals.c.contact_id,
            contact.c.name.label("contact_name"),
            deals.c.value,
            deals.c.close_date,
            deliveries.c.created_at,
            deliveries.c.updated_at,
            added.c.name.label("created_by_name"),
            changed.c.name.label("updated_by_name"),
        )
        .select_from(
            _with_delivery()
            .join(org, deals.c.organization_id == org.c.id)
            .outerjoin(contact, deals.c.contact_id == contact.c.id)
            .outerjoin(added, deliveries.c.created_by == added.c.id)
            .outerjoin(changed, deliveries.c.updated_by == changed.c.id)
        )
        .where(has_delivery_row(), deals.c.id == deal_id)
    )


def delivery_update_select() -> Select:
    """Delivery updates with their stage name and who added and changed them, inactive ones
    included."""
    query = select(
        delivery_updates,
        delivery_stages.c.name.label("stage"),
    ).select_from(
        delivery_updates.join(
            delivery_stages, delivery_updates.c.delivery_stage_id == delivery_stages.c.id
        )
    )
    return with_people(query, delivery_updates)


def delivery_stage_names() -> Select:
    """Decision 24: the starting names in their order, then the rest A to Z."""
    starting = {stage_key(name): index for index, name in enumerate(STARTING_DELIVERY_STAGES)}
    order = case(starting, value=delivery_stages.c.name_key, else_=len(starting))
    return select(delivery_stages.c.id, delivery_stages.c.name).order_by(
        order, delivery_stages.c.name_key
    )
