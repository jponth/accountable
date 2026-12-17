"""Organization requests and responses."""

from pydantic import BaseModel

from ._shared import Industry, LongText, Name, Website, _Patch, _Who
from .contacts import ContactOut
from .deals import DealOut


class OrganizationCreate(BaseModel):
    name: Name
    website: Website = None
    industry: Industry = None
    notes: LongText = None


class OrganizationUpdate(_Patch):
    not_null = ("name",)
    name: Name | None = None
    website: Website = None
    industry: Industry = None
    notes: LongText = None


class OrganizationOut(_Who):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    is_active: bool


class OrganizationListItem(OrganizationOut):
    contact_count: int
    open_deal_count: int
    open_pipeline_value: int


class DeactivatePreview(BaseModel):
    contacts: int
    deals: int


class OrganizationDetail(OrganizationListItem):
    contacts: list[ContactOut]
    deals: list[DealOut]
