"""Delivery requests and responses."""

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, Field

from ._shared import Name, Stage, _not_blank, _Patch, _strip, _Who

DeliveryStatus = Literal["not_started", "started", "work_in_progress", "completed"]
StageName = Annotated[
    str, BeforeValidator(_strip), AfterValidator(_not_blank), Field(max_length=100)
]
Percent = Annotated[int, Field(ge=0, le=100)]


class DeliveryRow(BaseModel):
    """One row of the Deliveries table (RULE-17, DLV-01). `id` is the deal's."""

    id: int
    name: str
    is_active: bool = Field(description="The deal's: a delivery is active when its deal is")
    deal_stage: Stage
    delivery_id: int | None
    project_manager: str | None
    status: DeliveryStatus = Field(description="RULE-18, worked out on every read")
    latest_stage: str | None
    latest_percent: int | None
    latest_reported_on: date | None


class DeliveryUpdateOut(_Who):
    id: int
    delivery_id: int
    stage: str
    percent_complete: int
    reported_on: date
    is_active: bool


class DeliveryDetail(DeliveryRow):
    """DLV-08. Who added and changed the delivery is empty until a project manager is assigned."""

    organization_id: int
    organization_name: str
    contact_id: int | None
    contact_name: str | None
    value: int
    close_date: date | None
    created_at: datetime | None
    updated_at: datetime | None
    created_by_name: str | None
    updated_by_name: str | None
    updates: list[DeliveryUpdateOut] = Field(description="Inactive ones included, latest first")


class ProjectManagerIn(BaseModel):
    project_manager: Name


class DeliveryUpdateCreate(BaseModel):
    stage: StageName = Field(description="A delivery stage name, added if it's new")
    percent_complete: Percent
    reported_on: date


class DeliveryUpdateChange(_Patch):
    not_null = ("stage", "percent_complete", "reported_on")
    stage: StageName | None = None
    percent_complete: Percent | None = None
    reported_on: date | None = None


class DeliveryStageOut(BaseModel):
    id: int
    name: str
