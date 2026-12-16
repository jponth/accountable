from fastapi import APIRouter, Depends
from sqlalchemy import ColumnElement, Connection, func, or_, select

from .. import schemas
from ..db import contacts, deals, organizations
from .common import many, read

router = APIRouter(tags=["search"])

LIMIT = 5
MIN_LENGTH = 2


def matches(column: ColumnElement, term: str) -> ColumnElement[bool]:
    """SRCH-06, decision 19: `term` anywhere in the column, ignoring case. lower() on both
    sides rather than ILIKE, which SQLite doesn't have; on SQLite, db.py makes lower() fold
    every letter as Postgres's does. `%` and `_` in the term are matched literally."""
    escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return func.lower(column).like(func.lower(f"%{escaped}%"), escape="\\")


@router.get("/search", response_model=schemas.SearchResults)
def search(q: str = "", conn: Connection = Depends(read)):
    """SRCH-02, SRCH-03: active organizations, contacts and deals matching q, up to 5 of each."""
    term = q.strip()
    if len(term) < MIN_LENGTH:
        return {"organizations": [], "contacts": [], "deals": []}
    org = organizations.alias("search_org")
    found_orgs = many(
        conn,
        select(organizations.c.id, organizations.c.name, organizations.c.industry)
        .where(organizations.c.is_active.is_(True), matches(organizations.c.name, term))
        .order_by(organizations.c.name)
        .limit(LIMIT),
    )
    found_contacts = many(
        conn,
        select(
            contacts.c.id, contacts.c.name, contacts.c.email, org.c.name.label("organization_name")
        )
        .select_from(contacts.outerjoin(org, contacts.c.organization_id == org.c.id))
        .where(
            contacts.c.is_active.is_(True),
            or_(matches(contacts.c.name, term), matches(contacts.c.email, term)),
        )
        .order_by(contacts.c.name)
        .limit(LIMIT),
    )
    found_deals = many(
        conn,
        select(deals.c.id, deals.c.name, deals.c.stage, org.c.name.label("organization_name"))
        .select_from(deals.join(org, deals.c.organization_id == org.c.id))
        .where(
            deals.c.is_active.is_(True), or_(matches(deals.c.name, term), matches(org.c.name, term))
        )
        .order_by(deals.c.name)
        .limit(LIMIT),
    )
    return {"organizations": found_orgs, "contacts": found_contacts, "deals": found_deals}
