"""Read definitions several routers share, each written once.

"Open", "late", "expected revenue", "open follow-up" and "which activities show" live here.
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
from .db import OPEN_STAGES, activities, contacts, deals, organizations, users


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
