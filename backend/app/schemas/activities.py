"""Activity requests and responses, and the follow-up lists."""

from datetime import date, datetime

from pydantic import BaseModel, Field

from ._shared import ActivityType, LoggedType, RequiredText, _Patch, _Who


class ActivityCreate(BaseModel):
    type: LoggedType
    contact_id: int | None = None
    deal_id: int | None = None
    description: RequiredText
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool = False


class ActivityUpdate(_Patch):
    not_null = ("type", "description", "occurred_at", "follow_up_done")
    type: LoggedType | None = None
    description: RequiredText | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool | None = None


class ActivityOut(_Who):
    id: int
    type: ActivityType
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    follow_up_done: bool
    follow_up_overdue: bool = Field(
        description="RULE-08: the follow-up isn't done and its date is before today"
    )
    is_active: bool


class FollowUp(ActivityOut):
    is_overdue: bool
    days: int = Field(description="Days overdue if overdue, otherwise days until due")


class FollowUps(BaseModel):
    overdue: list[FollowUp]
    upcoming: list[FollowUp]
