"""Organizations: adding, editing, and deactivating with the cascade (RULE-11)."""

from typing import Any

from sqlalchemy import Connection, func, insert, select, update

from ..db import OPEN_STAGES, contacts, deals, organizations
from ._shared import _changed, _get, _stamp_new


def create_organization(conn: Connection, data: dict[str, Any], user_id: str) -> int:
    values = _stamp_new({**data, "is_active": True}, user_id)
    return conn.execute(
        insert(organizations).values(values).returning(organizations.c.id)
    ).scalar_one()


def update_organization(conn: Connection, org_id: int, data: dict[str, Any], user_id: str) -> None:
    _get(conn, organizations, org_id, "Organization")
    if data:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == org_id)
            .values(**data, **_changed(user_id))
        )


def deactivate_preview(conn: Connection, org_id: int) -> dict[str, int]:
    _get(conn, organizations, org_id, "Organization")
    contact_count = conn.execute(
        select(func.count())
        .select_from(contacts)
        .where(contacts.c.organization_id == org_id, contacts.c.is_active.is_(True))
    ).scalar_one()
    deal_count = conn.execute(
        select(func.count())
        .select_from(deals)
        .where(
            deals.c.organization_id == org_id,
            deals.c.is_active.is_(True),
            deals.c.stage.in_(OPEN_STAGES),
        )
    ).scalar_one()
    return {"contacts": contact_count, "deals": deal_count}


def deactivate_organization(conn: Connection, org_id: int, user_id: str) -> None:
    _get(conn, organizations, org_id, "Organization")
    stamp = _changed(user_id)
    conn.execute(
        update(organizations).where(organizations.c.id == org_id).values(is_active=False, **stamp)
    )
    conn.execute(
        update(contacts)
        .where(contacts.c.organization_id == org_id, contacts.c.is_active.is_(True))
        .values(is_active=False, deactivated_with_org_id=org_id, **stamp)
    )
    conn.execute(
        update(deals)
        .where(
            deals.c.organization_id == org_id,
            deals.c.is_active.is_(True),
            deals.c.stage.in_(OPEN_STAGES),
        )
        .values(is_active=False, deactivated_with_org_id=org_id, **stamp)
    )


def reactivate_organization(conn: Connection, org_id: int, user_id: str) -> None:
    _get(conn, organizations, org_id, "Organization")
    stamp = _changed(user_id)
    conn.execute(
        update(organizations).where(organizations.c.id == org_id).values(is_active=True, **stamp)
    )
    for table in (contacts, deals):
        conn.execute(
            update(table)
            .where(table.c.deactivated_with_org_id == org_id)
            .values(is_active=True, deactivated_with_org_id=None, **stamp)
        )
