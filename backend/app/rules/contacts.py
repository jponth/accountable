"""Contacts: adding and editing."""

from datetime import datetime
from typing import Any

from sqlalchemy import Connection, insert, select, update

from ..db import contacts, organizations
from ._shared import _changed, _get, _require, _stamp_new


def _active_contact_id(conn: Connection, contact_id: int | None) -> int | None:
    """The contact's id if it's active, else None. Used when the app links a deal's main
    contact to a new activity on its own: linking an inactive one would hide the activity."""
    if contact_id is None:
        return None
    active = conn.execute(select(contacts.c.is_active).where(contacts.c.id == contact_id)).scalar()
    return contact_id if active else None


def create_contact(
    conn: Connection, data: dict[str, Any], user_id: str, at: datetime | None = None
) -> int:
    _require(conn, organizations, data.get("organization_id"), "organization_id", "Organization")
    values = {"status": "lead", **data, "is_active": True}
    statement = insert(contacts).values(_stamp_new(values, user_id, at)).returning(contacts.c.id)
    return conn.execute(statement).scalar_one()


def update_contact(conn: Connection, contact_id: int, data: dict[str, Any], user_id: str) -> None:
    _get(conn, contacts, contact_id, "Contact")
    if "organization_id" in data:
        _require(conn, organizations, data["organization_id"], "organization_id", "Organization")
    if data:
        conn.execute(
            update(contacts).where(contacts.c.id == contact_id).values(**data, **_changed(user_id))
        )
