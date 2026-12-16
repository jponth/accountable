from fastapi import APIRouter, Depends, status
from sqlalchemy import Connection

from .. import db, queries, rules, schemas
from ..auth import User, current_user
from ..db import activities, contacts, deals
from .common import many, one, read

router = APIRouter(prefix="/contacts", tags=["contacts"])


def _get(conn: Connection, contact_id: int) -> dict:
    return one(conn, queries.contact_select().where(contacts.c.id == contact_id), "Contact")


@router.get("", response_model=list[schemas.ContactOut])
def list_contacts(
    status: schemas.Status | None = None,
    include_inactive: bool = False,
    conn: Connection = Depends(read),
):
    query = queries.contact_select().order_by(contacts.c.name)
    if status is not None:
        query = query.where(contacts.c.status == status)
    if not include_inactive:
        query = query.where(contacts.c.is_active.is_(True))
    return many(conn, query)


@router.post("", response_model=schemas.ContactOut, status_code=status.HTTP_201_CREATED)
def create_contact(body: schemas.ContactCreate, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        contact_id = rules.create_contact(conn, body.model_dump(), user.id)
        return _get(conn, contact_id)


@router.get("/{contact_id}", response_model=schemas.ContactDetail)
def get_contact(contact_id: int, conn: Connection = Depends(read)):
    contact = _get(conn, contact_id)
    contact["deals"] = many(
        conn,
        queries.deal_select().where(deals.c.contact_id == contact_id).order_by(deals.c.name),
    )
    contact["timeline"] = many(
        conn, queries.visible_activities().where(activities.c.contact_id == contact_id)
    )
    return contact


@router.patch("/{contact_id}", response_model=schemas.ContactOut)
def update_contact(
    contact_id: int, body: schemas.ContactUpdate, user: User = Depends(current_user)
):
    with db.get_engine().begin() as conn:
        rules.update_contact(conn, contact_id, body.changes(), user.id)
        return _get(conn, contact_id)


@router.post("/{contact_id}/deactivate", response_model=schemas.ContactOut)
def deactivate_contact(contact_id: int, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.deactivate(conn, contacts, contact_id, user.id)
        return _get(conn, contact_id)


@router.post("/{contact_id}/reactivate", response_model=schemas.ContactOut)
def reactivate_contact(contact_id: int, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.reactivate(conn, contacts, contact_id, user.id)
        return _get(conn, contact_id)
