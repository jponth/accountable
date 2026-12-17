from fastapi import APIRouter, Depends, status
from sqlalchemy import Connection, case, select

from .. import db, queries, rules, schemas
from ..auth import User, current_user
from ..db import STAGES, activities, contacts, deals, deliveries
from .common import many, one, read

router = APIRouter(prefix="/deals", tags=["deals"])

_stage_order = case({stage: index for index, stage in enumerate(STAGES)}, value=deals.c.stage)


def _get(conn: Connection, deal_id: int) -> dict:
    return one(conn, queries.deal_select().where(deals.c.id == deal_id), "Deal")


@router.get("", response_model=list[schemas.DealOut])
def list_deals(include_inactive: bool = False, conn: Connection = Depends(read)):
    query = queries.deal_select().order_by(_stage_order, deals.c.position, deals.c.id)
    if not include_inactive:
        query = query.where(deals.c.is_active.is_(True))
    return many(conn, query)


@router.post("", response_model=schemas.DealOut, status_code=status.HTTP_201_CREATED)
def create_deal(body: schemas.DealCreate, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        deal_id = rules.create_deal(conn, body.model_dump(), user.id)
        return _get(conn, deal_id)


@router.get("/{deal_id}", response_model=schemas.DealDetail)
def get_deal(deal_id: int, conn: Connection = Depends(read)):
    deal = _get(conn, deal_id)
    contact = None
    if deal["contact_id"] is not None:
        contact = conn.execute(
            select(contacts.c.status, contacts.c.is_active).where(
                contacts.c.id == deal["contact_id"]
            )
        ).first()
    deal["contact_status"] = contact.status if contact else None
    deal["contact_is_active"] = contact.is_active if contact else None
    delivery = select(deliveries.c.id).where(deliveries.c.deal_id == deal_id)
    deal["has_delivery"] = conn.execute(delivery).first() is not None
    deal["timeline"] = many(
        conn, queries.visible_activities().where(activities.c.deal_id == deal_id)
    )
    return deal


@router.patch("/{deal_id}", response_model=schemas.DealOut)
def update_deal(deal_id: int, body: schemas.DealUpdate, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.update_deal(conn, deal_id, body.changes(), user.id)
        return _get(conn, deal_id)


@router.post("/{deal_id}/move", response_model=schemas.DealOut)
def move_deal(deal_id: int, body: schemas.DealMove, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.move_deal(conn, deal_id, body.stage, body.before_id, body.after_id, user.id)
        return _get(conn, deal_id)


@router.post("/{deal_id}/deactivate", response_model=schemas.DealOut)
def deactivate_deal(deal_id: int, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.deactivate(conn, deals, deal_id, user.id)
        return _get(conn, deal_id)


@router.post("/{deal_id}/reactivate", response_model=schemas.DealOut)
def reactivate_deal(deal_id: int, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.reactivate(conn, deals, deal_id, user.id)
        return _get(conn, deal_id)
