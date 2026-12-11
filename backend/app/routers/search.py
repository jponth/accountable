from fastapi import APIRouter, Depends
from sqlalchemy import Connection, or_, select

from .. import schemas
from ..db import contacts, deals, organizations
from .common import many, read

router = APIRouter(tags=["search"])

LIMIT = 5
MIN_LENGTH = 2


@router.get("/search", response_model=schemas.SearchResults)
def search(q: str = "", conn: Connection = Depends(read)):
    """SRCH-02, SRCH-03: active organizations, contacts and deals matching q, up to 5 of each."""
    term = q.strip()
    if len(term) < MIN_LENGTH:
        return {"organizations": [], "contacts": [], "deals": []}
    escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    pattern = f"%{escaped}%"

    def like(column):
        return column.ilike(pattern, escape="\\")

    org = organizations.alias("search_org")
    found_orgs = many(
        conn,
        select(organizations.c.id, organizations.c.name, organizations.c.industry)
        .where(organizations.c.is_active.is_(True), like(organizations.c.name))
        .order_by(organizations.c.name)
        .limit(LIMIT),
    )
    found_contacts = many(
        conn,
        select(
            contacts.c.id, contacts.c.name, contacts.c.email, org.c.name.label("organization_name")
        )
        .select_from(contacts.outerjoin(org, contacts.c.organization_id == org.c.id))
        .where(contacts.c.is_active.is_(True), or_(like(contacts.c.name), like(contacts.c.email)))
        .order_by(contacts.c.name)
        .limit(LIMIT),
    )
    found_deals = many(
        conn,
        select(deals.c.id, deals.c.name, deals.c.stage, org.c.name.label("organization_name"))
        .select_from(deals.join(org, deals.c.organization_id == org.c.id))
        .where(deals.c.is_active.is_(True), or_(like(deals.c.name), like(org.c.name)))
        .order_by(deals.c.name)
        .limit(LIMIT),
    )
    return {"organizations": found_orgs, "contacts": found_contacts, "deals": found_deals}
