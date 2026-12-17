"""Contact requests and responses."""

from pydantic import BaseModel

from ._shared import Email, JobTitle, Name, Phone, Status, _Patch, _Who
from .activities import ActivityOut
from .deals import DealOut


class ContactCreate(BaseModel):
    name: Name
    email: Email = None
    phone: Phone = None
    job_title: JobTitle = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactUpdate(_Patch):
    not_null = ("name", "status")
    name: Name | None = None
    email: Email = None
    phone: Phone = None
    job_title: JobTitle = None
    organization_id: int | None = None
    status: Status | None = None


class ContactOut(_Who):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    organization_is_active: bool | None
    status: Status
    is_active: bool
    deactivated_with_org_id: int | None


class ContactDetail(ContactOut):
    deals: list[DealOut]
    timeline: list[ActivityOut]
