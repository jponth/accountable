"""Deals: stage rules, card order on the pipeline, adding, editing and moving."""

from datetime import datetime
from typing import Any

from sqlalchemy import Connection, func, insert, select, update

from .. import clock
from ..db import activities, contacts, deals, organizations
from ._shared import FieldError, _changed, _get, _require, _stamp_new
from .contacts import _active_contact_id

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
