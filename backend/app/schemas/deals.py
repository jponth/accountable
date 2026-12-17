"""Deal requests and responses."""

from datetime import date

from pydantic import BaseModel, Field

from ._shared import Name, Probability, Stage, Status, Value, _Patch, _Who
from .activities import ActivityOut


class DealCreate(BaseModel):
    name: Name
    organization_id: int
    contact_id: int | None = None
    stage: Stage = "new"
    value: Value
    probability: Probability | None = None
    close_date: date | None = None


class DealUpdate(_Patch):
    not_null = ("name", "organization_id", "stage", "value", "probability")
    name: Name | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | None = None
    value: Value | None = None
    probability: Probability | None = None
    close_date: date | None = None


class DealMove(BaseModel):
    stage: Stage
    before_id: int | None = None
    after_id: int | None = None


class DealOut(_Who):
    id: int
    name: str
    organization_id: int
    organization_name: str
    organization_is_active: bool
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value: int
    probability: int
    close_date: date | None
    position: float
    expected_revenue: float
    is_late: bool
    is_active: bool
    deactivated_with_org_id: int | None


class DealDetail(DealOut):
    contact_status: Status | None
    contact_is_active: bool | None
    has_delivery: bool = Field(description="RULE-17: a project manager has been assigned")
    timeline: list[ActivityOut]
