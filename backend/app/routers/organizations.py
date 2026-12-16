from fastapi import APIRouter, Depends, status
from sqlalchemy import Connection

from .. import db, queries, rules, schemas
from ..auth import User, current_user
from ..db import contacts, deals, organizations
from .common import many, one, read

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _get(conn: Connection, org_id: int) -> dict:
    return one(
        conn,
        queries.organization_select().where(organizations.c.id == org_id),
        "Organization",
    )


@router.get("", response_model=list[schemas.OrganizationListItem])
def list_organizations(include_inactive: bool = False, conn: Connection = Depends(read)):
    query = queries.organization_select().order_by(organizations.c.name)
    if not include_inactive:
        query = query.where(organizations.c.is_active.is_(True))
    return many(conn, query)


@router.post("", response_model=schemas.OrganizationListItem, status_code=status.HTTP_201_CREATED)
def create_organization(body: schemas.OrganizationCreate, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        org_id = rules.create_organization(conn, body.model_dump(), user.id)
        return _get(conn, org_id)


@router.get("/{org_id}", response_model=schemas.OrganizationDetail)
def get_organization(org_id: int, conn: Connection = Depends(read)):
    org = _get(conn, org_id)
    org["contacts"] = many(
        conn,
        queries.contact_select()
        .where(contacts.c.organization_id == org_id)
        .order_by(contacts.c.name),
    )
    org["deals"] = many(
        conn,
        queries.deal_select().where(deals.c.organization_id == org_id).order_by(deals.c.name),
    )
    return org


@router.patch("/{org_id}", response_model=schemas.OrganizationListItem)
def update_organization(
    org_id: int, body: schemas.OrganizationUpdate, user: User = Depends(current_user)
):
    with db.get_engine().begin() as conn:
        rules.update_organization(conn, org_id, body.changes(), user.id)
        return _get(conn, org_id)


@router.get("/{org_id}/deactivate-preview", response_model=schemas.DeactivatePreview)
def deactivate_preview(org_id: int, conn: Connection = Depends(read)):
    return rules.deactivate_preview(conn, org_id)


@router.post("/{org_id}/deactivate", response_model=schemas.OrganizationListItem)
def deactivate_organization(org_id: int, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.deactivate_organization(conn, org_id, user.id)
        return _get(conn, org_id)


@router.post("/{org_id}/reactivate", response_model=schemas.OrganizationListItem)
def reactivate_organization(org_id: int, user: User = Depends(current_user)):
    with db.get_engine().begin() as conn:
        rules.reactivate_organization(conn, org_id, user.id)
        return _get(conn, org_id)
