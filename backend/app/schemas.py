"""Pydantic request and response models for every endpoint."""

from datetime import date, datetime
from typing import Annotated, Any, ClassVar, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    EmailStr,
    Field,
    ValidationInfo,
    field_validator,
)

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
OpenStage = Literal["new", "qualified", "proposal", "negotiation"]
Status = Literal["lead", "qualified", "customer"]
LoggedType = Literal["note", "call", "email"]
ActivityType = Literal["note", "call", "email", "stage_change"]


def _strip(value: Any) -> Any:
    return value.strip() if isinstance(value, str) else value


def _blank_to_none(value: Any) -> Any:
    value = _strip(value)
    return None if value == "" else value


def _not_blank(value: str) -> str:
    if not value:
        raise ValueError("This field is required")
    return value


Name = Annotated[str, BeforeValidator(_strip), AfterValidator(_not_blank), Field(max_length=200)]
RequiredText = Annotated[str, BeforeValidator(_strip), AfterValidator(_not_blank)]


_BlankIsNone = BeforeValidator(_blank_to_none)


def _web_address(value: str | None) -> str | None:
    """`acme.com` becomes `https://acme.com`, so the link leaves the app. Only http and https."""
    if value is None:
        return None
    if " " in value:
        raise ValueError("Enter a web address, such as acme.com")
    scheme, sep, rest = value.partition("://")
    if not sep:
        if ":" in value.split("/")[0] and not value.split("/")[0].split(":")[-1].isdigit():
            # Something like "javascript:..." or "mailto:...": not a web address.
            raise ValueError("Enter a web address, such as acme.com")
        return f"https://{value}"
    if scheme.lower() not in ("http", "https") or not rest:
        raise ValueError("Enter a web address, such as acme.com")
    return value


Website = Annotated[
    Annotated[str, Field(max_length=500)] | None,
    BeforeValidator(_blank_to_none),
    AfterValidator(_web_address),
]
Industry = Annotated[Annotated[str, Field(max_length=100)] | None, _BlankIsNone]
LongText = Annotated[str | None, _BlankIsNone]
Phone = Annotated[Annotated[str, Field(max_length=50)] | None, _BlankIsNone]
JobTitle = Annotated[Annotated[str, Field(max_length=100)] | None, _BlankIsNone]
Email = Annotated[EmailStr | None, BeforeValidator(_blank_to_none)]
# REC-04: whole dollars up to a billion, well inside the deals.value column's 32-bit integer
MAX_DEAL_VALUE = 1_000_000_000
Value = Annotated[int, Field(ge=0, le=MAX_DEAL_VALUE)]
Probability = Annotated[int, Field(ge=0, le=100)]


class _Patch(BaseModel):
    """PATCH bodies: every field optional, but fields the record needs can't be set to null."""

    not_null: ClassVar[tuple[str, ...]] = ()

    @field_validator("*")
    @classmethod
    def _check_not_null(cls, value: Any, info: ValidationInfo) -> Any:
        if value is None and info.field_name in cls.not_null:
            raise ValueError("This field is required")
        return value

    def changes(self) -> dict[str, Any]:
        return self.model_dump(exclude_unset=True)


# ---------------------------------------------------------------- organizations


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


class _Who(BaseModel):
    """REC-01, AUTH-10, AUTH-11: who added the record and who last changed it, by name."""

    created_at: datetime
    updated_at: datetime
    created_by_name: str
    updated_by_name: str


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


# ---------------------------------------------------------------- contacts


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


# ---------------------------------------------------------------- deals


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


# ---------------------------------------------------------------- activities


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


# ---------------------------------------------------------------- details


class OrganizationDetail(OrganizationListItem):
    contacts: list[ContactOut]
    deals: list[DealOut]


class ContactDetail(ContactOut):
    deals: list[DealOut]
    timeline: list[ActivityOut]


class DealDetail(DealOut):
    contact_status: Status | None
    contact_is_active: bool | None
    timeline: list[ActivityOut]


# ---------------------------------------------------------------- dashboard


class Summary(BaseModel):
    overdue_followups: int
    late_deals: int


class MonthFigure(BaseModel):
    month: str = Field(description="YYYY-MM")
    revenue: int
    deals_won: int
    is_current: bool


class StageFigure(BaseModel):
    stage: OpenStage
    count: int
    value: int
    expected_revenue: int


class FunnelStep(BaseModel):
    stage: OpenStage
    count: int
    reached_value: int = Field(description="Value of open deals at this stage or a later open one")
    carried_share: float | None = Field(description="reached_value as a share of the step before")


class Dashboard(BaseModel):
    today: date
    summary: Summary
    revenue_this_month: int
    revenue_last_month: int
    deals_won_this_month: int
    deals_won_last_month: int
    open_pipeline_value: int
    open_deal_count: int
    late_deal_count: int
    expected_revenue: int
    stages: list[StageFigure]
    monthly: list[MonthFigure]
    funnel: list[FunnelStep]
    followups: FollowUps
    recent_activity: list[ActivityOut]


# ---------------------------------------------------------------- search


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


# ---------------------------------------------------------------- signing in


class User(BaseModel):
    id: str
    name: str
    email: str


class AuthConfig(BaseModel):
    """What the browser needs to sign in. The publishable key is meant to be public."""

    mode: Literal["local", "supabase"]
    url: str | None = None
    publishable_key: str | None = None


class LocalSignIn(BaseModel):
    email: str
    password: str


class LocalSession(BaseModel):
    token: str
    user: User
