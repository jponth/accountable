"""What every record's rules share: errors, the who-and-when stamps, finding a record,
and making one inactive or active again."""

from datetime import datetime
from typing import Any

from sqlalchemy import Connection, Table, select, update

from .. import clock


class NotFound(Exception):
    def __init__(self, what: str):
        super().__init__(f"{what} not found")
        self.what = what


class Conflict(Exception):
    pass


class FieldError(Exception):
    """A bad value in one field of the request. Shown as a 422 beside that field."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


def _get(conn: Connection, table: Table, record_id: int, label: str):
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise NotFound(label)
    return row


def _stamp_new(values: dict[str, Any], user_id: str, at: datetime | None = None) -> dict[str, Any]:
    """RULE-16: a new record is added, and so last changed, by the acting user."""
    stamp = at or clock.now()
    return {
        **values,
        "created_at": stamp,
        "updated_at": stamp,
        "created_by": user_id,
        "updated_by": user_id,
    }


def _changed(user_id: str, at: datetime | None = None) -> dict[str, Any]:
    """RULE-16: the stamp for any change to a record."""
    return {"updated_at": at or clock.now(), "updated_by": user_id}


def _require(conn: Connection, table: Table, record_id: int | None, field: str, label: str):
    if record_id is None:
        return None
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise FieldError(field, f"{label} not found")
    return row


_LABELS = {"contacts": "Contact", "deals": "Deal", "activities": "Activity"}


def deactivate(conn: Connection, table: Table, record_id: int, user_id: str) -> None:
    """Make one contact, deal or activity inactive. Touches only that record."""
    _get(conn, table, record_id, _LABELS[table.name])
    conn.execute(
        update(table).where(table.c.id == record_id).values(is_active=False, **_changed(user_id))
    )


def reactivate(conn: Connection, table: Table, record_id: int, user_id: str) -> None:
    """Make one contact, deal or activity active again, with every field and link as it was."""
    _get(conn, table, record_id, _LABELS[table.name])
    values: dict[str, Any] = {"is_active": True, **_changed(user_id)}
    if "deactivated_with_org_id" in table.c:
        values["deactivated_with_org_id"] = None
    conn.execute(update(table).where(table.c.id == record_id).values(**values))
