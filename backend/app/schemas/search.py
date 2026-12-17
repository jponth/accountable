"""Global search results."""

from pydantic import BaseModel

from ._shared import Stage


class OrganizationHit(BaseModel):
    id: int
    name: str
    industry: str | None


class ContactHit(BaseModel):
    id: int
    name: str
    email: str | None
    organization_name: str | None


class DealHit(BaseModel):
    id: int
    name: str
    organization_name: str
    stage: Stage


class SearchResults(BaseModel):
    organizations: list[OrganizationHit]
    contacts: list[ContactHit]
    deals: list[DealHit]
