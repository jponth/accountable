"""Deliveries of won deals. Every delivery route takes the deal's id: a deal has at most one
delivery, and a Not started one has no delivery id yet."""

from fastapi import APIRouter, Depends, status
from sqlalchemy import Connection, case

from .. import db, queries, rules, schemas
from ..auth import User, current_user
from ..db import deals, delivery_updates
from .common import many, one, read

router = APIRouter(tags=["deliveries"])

# DLV-02: progress order, then deal name
_status_order = case(
    {"not_started": 0, "started": 1, "work_in_progress": 2, "completed": 3},
    value=queries.delivery_status(),
)


def _detail(conn: Connection, deal_id: int) -> dict:
    delivery = one(conn, queries.delivery_detail(deal_id), "Delivery")
    updates = queries.delivery_update_select().order_by(
        delivery_updates.c.reported_on.desc(), delivery_updates.c.id.desc()
    )
    delivery_id = delivery["delivery_id"]
    delivery["updates"] = (
        []
        if delivery_id is None
        else many(conn, updates.where(delivery_updates.c.delivery_id == delivery_id))
    )
    return delivery


def _update(conn: Connection, update_id: int) -> dict:
    query = queries.delivery_update_select().where(delivery_updates.c.id == update_id)
    return one(conn, query, "Delivery update")


@router.get("/deliveries", response_model=list[schemas.DeliveryRow])
def list_deliveries(include_inactive: bool = False, conn: Connection = Depends(read)):
    query = queries.delivery_rows(include_inactive).order_by(_status_order, deals.c.name)
    return many(conn, query)


@router.get("/deliveries/{deal_id}", response_model=schemas.DeliveryDetail)
def get_delivery(deal_id: int, conn: Connection = Depends(read)):
    return _detail(conn, deal_id)


@router.put("/deliveries/{deal_id}/project-manager", response_model=schemas.DeliveryDetail)
def set_project_manager(
    deal_id: int, body: schemas.ProjectManagerIn, user: User = Depends(current_user)
):
    with db.get_engine().begin() as conn:
        rules.set_project_manager(conn, deal_id, body.project_manager, user.id)
        return _detail(conn, deal_id)


@router.post(
    "/deliveries/{deal_id}/updates",
    response_model=schemas.DeliveryUpdateOut,
    status_code=status.HTTP_201_CREATED,
)
def add_update(
    deal_id: int, body: schemas.DeliveryUpdateCreate, user: User = Depends(current_user)
):
    with db.get_engine().begin() as conn:
        update_id = rules.add_update(conn, deal_id, body.model_dump(), user.id)
        return _update(conn, update_id)


@router.patch("/delivery-updates/{update_id}", response_model=schemas.DeliveryUpdateOut)
def edit_update(
    update_id: int, body: schemas.DeliveryUpdateChange, user: User = Depends(current_user)
):
    with db.get_engine().begin() as conn:
        rules.update_update(conn, update_id, body.changes(), user.id)
        return _update(conn, update_id)


@router.post("/delivery-updates/{update_id}/deactivate", response_model=schemas.DeliveryUpdateOut)
def deactivate_update(update_id: int, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.set_update_active(conn, update_id, False, user.id)
        return _update(conn, update_id)


@router.post("/delivery-updates/{update_id}/reactivate", response_model=schemas.DeliveryUpdateOut)
def reactivate_update(update_id: int, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.set_update_active(conn, update_id, True, user.id)
        return _update(conn, update_id)


@router.get("/delivery-stages", response_model=list[schemas.DeliveryStageOut])
def list_stages(conn: Connection = Depends(read)):
    return many(conn, queries.delivery_stage_names())
