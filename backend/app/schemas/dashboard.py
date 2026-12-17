"""The dashboard's figures, in one response."""

from datetime import date

from pydantic import BaseModel, Field

from ._shared import OpenStage
from .activities import ActivityOut, FollowUps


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
