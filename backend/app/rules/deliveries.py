"""Deliveries of won deals: the project manager, delivery updates and delivery stage names.

None of these write an activity (RULE-26), and none change a delivery whose deal is
inactive (decision 23)."""

from datetime import date
from typing import Any

from sqlalchemy import Connection, and_, insert, or_, select, update
from sqlalchemy.exc import IntegrityError

from .. import clock
from ..db import deals, deliveries, delivery_stages, delivery_updates, stage_key
from ._shared import Conflict, FieldError, _changed, _get, _stamp_new

PERCENT = "percent_complete"


def _active_deal(conn: Connection, deal_id: int):
    deal = _get(conn, deals, deal_id, "Deal")
    if not deal["is_active"]:
        raise Conflict("This deal is inactive, so its delivery can't be changed")
    return deal


def _delivery_of(conn: Connection, deal_id: int):
    query = select(deliveries).where(deliveries.c.deal_id == deal_id)
    return conn.execute(query).mappings().first()


def set_project_manager(conn: Connection, deal_id: int, name: str, user_id: str) -> int:
    """Assign the first project manager, which starts the delivery (decision 21), or change it
    (RULE-25). Returns the delivery's id."""
    deal = _active_deal(conn, deal_id)
    name = name.strip()
    if not name:
        raise FieldError("project_manager", "This field is required")
    delivery = _delivery_of(conn, deal_id)
    if delivery is not None:
        conn.execute(
            update(deliveries)
            .where(deliveries.c.id == delivery["id"])
            .values(project_manager=name, **_changed(user_id))
        )
        return delivery["id"]
    if deal["stage"] != "won":
        raise Conflict("Only a won deal can get a delivery")
    values = _stamp_new({"deal_id": deal_id, "project_manager": name}, user_id)
    return conn.execute(insert(deliveries).values(values).returning(deliveries.c.id)).scalar_one()


def _find_stage(conn: Connection, key: str) -> int | None:
    query = select(delivery_stages.c.id).where(delivery_stages.c.name_key == key)
    return conn.execute(query).scalar()


def stage_for(conn: Connection, name: str, user_id: str) -> int:
    """The delivery stage with this name, ignoring case and spaces at either end, added for
    everyone if it's new (decision 24)."""
    name = name.strip()
    key = stage_key(name)
    if not key:
        raise FieldError("stage", "This field is required")
    found = _find_stage(conn, key)
    if found is not None:
        return found
    values = {"name": name, "name_key": key, "created_at": clock.now(), "created_by": user_id}
    try:
        with conn.begin_nested():
            statement = insert(delivery_stages).values(values).returning(delivery_stages.c.id)
            return conn.execute(statement).scalar_one()
    except IntegrityError:
        # Someone else added the same name at the same moment: use theirs
        found = _find_stage(conn, key)
        if found is None:
            raise
        return found


def _check_date(reported_on: date) -> None:
    """RULE-21"""
    if reported_on > clock.today():
        raise FieldError("reported_on", "Can't be in the future.")


def _neighbors(
    conn: Connection, delivery_id: int, reported_on: date, update_id: int | None
) -> tuple[int | None, int | None]:
    """The percentages of the active updates just before and just after a place in the
    RULE-19 order (date, then when added). A new update (no id yet) goes last on its date."""
    rows = delivery_updates.c
    others = and_(rows.delivery_id == delivery_id, rows.is_active.is_(True))
    if update_id is None:
        before = rows.reported_on <= reported_on
        after = rows.reported_on > reported_on
    else:
        others = and_(others, rows.id != update_id)
        same_day = rows.reported_on == reported_on
        before = or_(rows.reported_on < reported_on, and_(same_day, rows.id < update_id))
        after = or_(rows.reported_on > reported_on, and_(same_day, rows.id > update_id))
    previous = select(rows.percent_complete).where(others, before)
    following = select(rows.percent_complete).where(others, after)
    previous = previous.order_by(rows.reported_on.desc(), rows.id.desc()).limit(1)
    following = following.order_by(rows.reported_on, rows.id).limit(1)
    return conn.execute(previous).scalar(), conn.execute(following).scalar()


def _check_order(
    conn: Connection, delivery_id: int, reported_on: date, percent: int, update_id: int | None
) -> None:
    """RULE-20: the percentage never goes down."""
    before, after = _neighbors(conn, delivery_id, reported_on, update_id)
    if before is not None and percent < before:
        raise FieldError(PERCENT, f"Must be at least {before}%, the update before it.")
    if after is not None and percent > after:
        raise FieldError(PERCENT, f"Can't be more than {after}%, the update after it.")


def add_update(conn: Connection, deal_id: int, data: dict[str, Any], user_id: str) -> int:
    """Add a delivery update. The delivery's own `updated_by` stays as it is (RULE-25)."""
    _active_deal(conn, deal_id)
    delivery = _delivery_of(conn, deal_id)
    if delivery is None:
        raise FieldError("project_manager", "Assign a project manager to add updates.")
    _check_date(data["reported_on"])
    _check_order(conn, delivery["id"], data["reported_on"], data[PERCENT], None)
    values = {
        "delivery_id": delivery["id"],
        "delivery_stage_id": stage_for(conn, data["stage"], user_id),
        PERCENT: data[PERCENT],
        "reported_on": data["reported_on"],
        "is_active": True,
    }
    statement = insert(delivery_updates).values(_stamp_new(values, user_id))
    return conn.execute(statement.returning(delivery_updates.c.id)).scalar_one()


def _update_and_deal(conn: Connection, update_id: int):
    """The update, after checking its deal is active (decision 23)."""
    row = _get(conn, delivery_updates, update_id, "Delivery update")
    delivery = _get(conn, deliveries, row["delivery_id"], "Delivery")
    _active_deal(conn, delivery["deal_id"])
    return row


def update_update(conn: Connection, update_id: int, data: dict[str, Any], user_id: str) -> None:
    """Edit an update. The same checks as adding one; an inactive update is outside the order
    until it's reactivated (RULE-24)."""
    row = _update_and_deal(conn, update_id)
    values = {key: data[key] for key in (PERCENT, "reported_on") if key in data}
    if "reported_on" in values:
        _check_date(values["reported_on"])
    if row["is_active"]:
        merged = {**row, **values}
        _check_order(conn, row["delivery_id"], merged["reported_on"], merged[PERCENT], update_id)
    if "stage" in data:
        values["delivery_stage_id"] = stage_for(conn, data["stage"], user_id)
    if values:
        conn.execute(
            update(delivery_updates)
            .where(delivery_updates.c.id == update_id)
            .values(**values, **_changed(user_id))
        )


def _check_reactivation(conn: Connection, row) -> None:
    """RULE-24"""
    percent = row[PERCENT]
    before, after = _neighbors(conn, row["delivery_id"], row["reported_on"], row["id"])
    if before is not None and percent < before:
        problem = f"{percent}% is less than the update before it ({before}%)"
    elif after is not None and percent > after:
        problem = f"{percent}% is more than the update after it ({after}%)"
    else:
        return
    raise FieldError(PERCENT, f"Can't reactivate: {problem}. Edit the updates around it first.")


def set_update_active(conn: Connection, update_id: int, active: bool, user_id: str) -> None:
    row = _update_and_deal(conn, update_id)
    if active and not row["is_active"]:
        _check_reactivation(conn, row)
    conn.execute(
        update(delivery_updates)
        .where(delivery_updates.c.id == update_id)
        .values(is_active=active, **_changed(user_id))
    )
