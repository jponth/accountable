"""Business rules. Every function takes a connection and runs inside the caller's
transaction (`with engine.begin() as conn:`), so a change happens completely or not at all."""

from datetime import datetime
from typing import Any

from sqlalchemy import Connection, Table, func, insert, select, update

from . import clock
from .db import OPEN_STAGES, activities, contacts, deals, organizations

STAGE_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

STAGE_LABEL = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

MIN_GAP = 1e-6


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


# ---------------------------------------------------------------- helpers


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


def _active_contact_id(conn: Connection, contact_id: int | None) -> int | None:
    """The contact's id if it's active, else None. Used when the app links a deal's main
    contact to a new activity on its own: linking an inactive one would hide the activity."""
    if contact_id is None:
        return None
    active = conn.execute(select(contacts.c.is_active).where(contacts.c.id == contact_id)).scalar()
    return contact_id if active else None


def _require(conn: Connection, table: Table, record_id: int | None, field: str, label: str):
    if record_id is None:
        return None
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise FieldError(field, f"{label} not found")
    return row


# ---------------------------------------------------------------- organizations and contacts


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


# ---------------------------------------------------------------- card order


def position_between(before: float | None, after: float | None) -> float:
    """Position for a card dropped between `before` (the card above) and `after`
    (the card below). Either can be None."""
    if before is None:
        return 1.0 if after is None else after - 1.0
    if after is None:
        return before + 1.0
    return (before + after) / 2.0


def renumber_column(conn: Connection, stage: str) -> None:
    rows = conn.execute(
        select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    ).all()
    for index, row in enumerate(rows, start=1):
        conn.execute(update(deals).where(deals.c.id == row.id).values(position=float(index)))


def _top_position(conn: Connection, stage: str, exclude_id: int | None = None) -> float:
    query = select(func.min(deals.c.position)).where(deals.c.stage == stage)
    if exclude_id is not None:
        query = query.where(deals.c.id != exclude_id)
    top = conn.execute(query).scalar()
    return 1.0 if top is None else top - 1.0


def _neighbor_position(conn: Connection, neighbor_id: int | None, stage: str, field: str):
    if neighbor_id is None:
        return None
    row = conn.execute(
        select(deals.c.position, deals.c.stage).where(deals.c.id == neighbor_id)
    ).first()
    if row is None:
        raise FieldError(field, "Deal not found")
    if row.stage != stage:
        raise FieldError(field, "That deal is in another stage")
    return row.position


# ---------------------------------------------------------------- deals


def apply_stage_change(
    conn: Connection,
    deal_id: int,
    new_stage: str,
    user_id: str,
    probability: int | None = None,
    at: datetime | None = None,
) -> None:
    """Change a deal's stage and apply the stage rules: probability, close date on Won and
    Lost, the main contact becoming a customer on Won, and a stage-change activity. Each is
    credited to the person who changed the stage (RULE-16)."""
    deal = _get(conn, deals, deal_id, "Deal")
    old_stage = deal["stage"]
    if old_stage == new_stage:
        return
    at = at or clock.now()
    values: dict[str, Any] = {
        "stage": new_stage,
        "probability": STAGE_PROBABILITY[new_stage] if probability is None else probability,
        **_changed(user_id, at),
    }
    if new_stage in ("won", "lost"):
        values["close_date"] = at.date()
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))

    if new_stage == "won" and deal["contact_id"] is not None:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == deal["contact_id"])
            .values(status="customer", **_changed(user_id, at))
        )

    conn.execute(
        insert(activities).values(
            _stamp_new(
                {
                    "type": "stage_change",
                    "deal_id": deal_id,
                    "contact_id": _active_contact_id(conn, deal["contact_id"]),
                    "description": (
                        f"Moved from {STAGE_LABEL[old_stage]} to {STAGE_LABEL[new_stage]}"
                    ),
                    "occurred_at": at,
                    "follow_up_date": None,
                    "follow_up_done": False,
                    "is_active": True,
                },
                user_id,
                at,
            )
        )
    )


def create_deal(
    conn: Connection, data: dict[str, Any], user_id: str, at: datetime | None = None
) -> int:
    _require(conn, organizations, data.get("organization_id"), "organization_id", "Organization")
    _require(conn, contacts, data.get("contact_id"), "contact_id", "Contact")
    stage = data.get("stage") or "new"
    values = {**data, "stage": stage}
    if values.get("probability") is None:
        values["probability"] = STAGE_PROBABILITY[stage]
    stamp = at or clock.now()
    if stage in ("won", "lost"):
        values["close_date"] = stamp.date()
    values["position"] = _top_position(conn, stage)
    values["is_active"] = True
    statement = insert(deals).values(_stamp_new(values, user_id, stamp)).returning(deals.c.id)
    deal_id = conn.execute(statement).scalar_one()
    if stage == "won" and values.get("contact_id") is not None:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == values["contact_id"])
            .values(status="customer", **_changed(user_id, stamp))
        )
    return deal_id


def update_deal(conn: Connection, deal_id: int, data: dict[str, Any], user_id: str) -> None:
    deal = _get(conn, deals, deal_id, "Deal")
    data = dict(data)
    if "organization_id" in data:
        if data["organization_id"] is None:
            raise FieldError("organization_id", "Organization is required")
        _require(conn, organizations, data["organization_id"], "organization_id", "Organization")
    if "contact_id" in data:
        _require(conn, contacts, data["contact_id"], "contact_id", "Contact")

    new_stage = data.pop("stage", None)
    typed_probability = data.pop("probability", None)
    stage_changes = new_stage is not None and new_stage != deal["stage"]

    if stage_changes and new_stage in ("won", "lost"):
        # Won or Lost sets the close date to today, whatever the body says.
        data.pop("close_date", None)

    if data:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**data, **_changed(user_id)))

    if stage_changes:
        # A probability the person typed (different from the current one) is kept.
        keep = typed_probability if typed_probability not in (None, deal["probability"]) else None
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(position=_top_position(conn, new_stage, exclude_id=deal_id))
        )
        apply_stage_change(conn, deal_id, new_stage, user_id, probability=keep)
    elif typed_probability is not None:
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(probability=typed_probability, **_changed(user_id))
        )


def move_deal(
    conn: Connection,
    deal_id: int,
    stage: str,
    before_id: int | None,
    after_id: int | None,
    user_id: str,
) -> None:
    """Drop a deal into `stage` between `before_id` (above) and `after_id` (below)."""
    deal = _get(conn, deals, deal_id, "Deal")
    if deal_id in (before_id, after_id):
        raise FieldError(
            "before_id" if before_id == deal_id else "after_id", "A deal can't be its own neighbor"
        )

    def compute() -> float | None:
        """The new position, or None when the neighbors are too close to fit between."""
        before = _neighbor_position(conn, before_id, stage, "before_id")
        after = _neighbor_position(conn, after_id, stage, "after_id")
        if before is not None and after is not None and after - before < MIN_GAP:
            return None
        return position_between(before, after)

    position = compute()
    if position is None:
        renumber_column(conn, stage)
        position = compute()
    conn.execute(
        update(deals).where(deals.c.id == deal_id).values(position=position, **_changed(user_id))
    )
    if stage != deal["stage"]:
        apply_stage_change(conn, deal_id, stage, user_id)


# ---------------------------------------------------------------- deactivating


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


# ---------------------------------------------------------------- activities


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
