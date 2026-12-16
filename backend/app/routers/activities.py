from fastapi import APIRouter, Depends, status
from sqlalchemy import Connection

from .. import db, queries, rules, schemas
from ..auth import User, current_user
from ..db import activities
from .common import many, one, read

router = APIRouter(prefix="/activities", tags=["activities"])


def _get(conn: Connection, activity_id: int) -> dict:
    return one(
        conn,
        queries.activity_select(include_inactive=True).where(activities.c.id == activity_id),
        "Activity",
    )


@router.get("", response_model=list[schemas.ActivityOut])
def list_activities(
    contact_id: int | None = None,
    deal_id: int | None = None,
    include_inactive: bool = False,
    conn: Connection = Depends(read),
):
    query = queries.activity_select(include_inactive).order_by(
        activities.c.occurred_at.desc(), activities.c.id.desc()
    )
    if contact_id is not None:
        query = query.where(activities.c.contact_id == contact_id)
    if deal_id is not None:
        query = query.where(activities.c.deal_id == deal_id)
    return many(conn, query)


@router.post("", response_model=schemas.ActivityOut, status_code=status.HTTP_201_CREATED)
def create_activity(body: schemas.ActivityCreate, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        activity_id = rules.log_activity(conn, body.model_dump(), user.id)
        return _get(conn, activity_id)


@router.patch("/{activity_id}", response_model=schemas.ActivityOut)
def update_activity(
    activity_id: int, body: schemas.ActivityUpdate, user: User = Depends(current_user)
):
    with db.get_engine().begin() as conn:
        rules.update_activity(conn, activity_id, body.changes(), user.id)
        return _get(conn, activity_id)


@router.post("/{activity_id}/deactivate", response_model=schemas.ActivityOut)
def deactivate_activity(activity_id: int, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.deactivate(conn, activities, activity_id, user.id)
        return _get(conn, activity_id)


@router.post("/{activity_id}/reactivate", response_model=schemas.ActivityOut)
def reactivate_activity(activity_id: int, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.reactivate(conn, activities, activity_id, user.id)
        return _get(conn, activity_id)
