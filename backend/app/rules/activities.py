"""Activities: logging and editing notes, calls and emails."""

from datetime import datetime
from typing import Any

from sqlalchemy import Connection, insert, update

from .. import clock
from ..db import activities, contacts, deals
from ._shared import Conflict, FieldError, _changed, _get, _require, _stamp_new
from .contacts import _active_contact_id


def log_activity(
    conn: Connection, data: dict[str, Any], user_id: str, at: datetime | None = None
) -> int:
    values = dict(data)
    if values.get("type") == "stage_change":
        raise FieldError("type", "Stage changes are recorded by the app")
    if values.get("contact_id") is None and values.get("deal_id") is None:
        raise FieldError("contact_id", "Choose a contact or a deal")
    _require(conn, contacts, values.get("contact_id"), "contact_id", "Contact")
    deal = _require(conn, deals, values.get("deal_id"), "deal_id", "Deal")
    if deal is not None and values.get("contact_id") is None:
        # An activity logged on a deal also links the deal's main contact, if it's active.
        values["contact_id"] = _active_contact_id(conn, deal["contact_id"])
    stamp = at or clock.now()
    if values.get("occurred_at") is None:
        values["occurred_at"] = stamp
    values.setdefault("follow_up_done", False)
    values["is_active"] = True
    statement = (
        insert(activities).values(_stamp_new(values, user_id, stamp)).returning(activities.c.id)
    )
    return conn.execute(statement).scalar_one()


def update_activity(conn: Connection, activity_id: int, data: dict[str, Any], user_id: str) -> None:
    activity = _get(conn, activities, activity_id, "Activity")
    if activity["type"] == "stage_change":
        raise Conflict("Stage-change entries can't be edited")
    if data.get("type") == "stage_change":
        raise FieldError("type", "Stage changes are recorded by the app")
    if "occurred_at" in data and data["occurred_at"] is None:
        raise FieldError("occurred_at", "Date is required")
    if data:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**data, **_changed(user_id))
        )
