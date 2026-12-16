"""The MVP's schema: organizations, contacts, deals and activities.

Revision ID: 0001
Revises:
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def _common() -> list[sa.Column]:
    return [
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column("is_active", sa.Boolean, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
    ]


def _org_fk(column: str) -> sa.Column:
    return sa.Column(column, sa.Integer, sa.ForeignKey("organizations.id", ondelete="RESTRICT"))


def _indexes(table: str, *columns: str) -> None:
    for column in ("is_active", *columns):
        op.create_index(f"ix_{table}_{column}", table, [column])


def upgrade() -> None:
    op.create_table(
        "organizations",
        *_common(),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("website", sa.String(500)),
        sa.Column("industry", sa.String(100)),
        sa.Column("notes", sa.Text),
    )
    _indexes("organizations", "name")

    op.create_table(
        "contacts",
        *_common(),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("email", sa.String(254)),
        sa.Column("phone", sa.String(50)),
        sa.Column("job_title", sa.String(100)),
        _org_fk("organization_id"),
        sa.Column("status", sa.String(20), nullable=False),
        _org_fk("deactivated_with_org_id"),
        sa.CheckConstraint(
            "status IN ('lead', 'qualified', 'customer')", name="ck_contacts_status"
        ),
    )
    _indexes("contacts", "name", "organization_id", "status", "deactivated_with_org_id")

    op.create_table(
        "deals",
        *_common(),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column(
            "organization_id",
            sa.Integer,
            sa.ForeignKey("organizations.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="RESTRICT")),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("value", sa.Integer, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date),
        sa.Column("position", sa.Float, nullable=False),
        _org_fk("deactivated_with_org_id"),
        sa.CheckConstraint(
            "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
            name="ck_deals_stage",
        ),
        sa.CheckConstraint("value >= 0", name="ck_deals_value"),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability"),
    )
    _indexes("deals", "name", "organization_id", "contact_id", "close_date")
    op.create_index("ix_deals_deactivated_with_org_id", "deals", ["deactivated_with_org_id"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])

    op.create_table(
        "activities",
        *_common(),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="RESTRICT")),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="RESTRICT")),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", sa.DateTime, nullable=False),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("follow_up_done", sa.Boolean, nullable=False),
        sa.CheckConstraint(
            "type IN ('note', 'call', 'email', 'stage_change')", name="ck_activities_type"
        ),
        sa.CheckConstraint(
            "contact_id IS NOT NULL OR deal_id IS NOT NULL", name="ck_activities_link"
        ),
    )
    _indexes("activities", "contact_id", "deal_id", "occurred_at", "follow_up_date")
