"""Deliveries of won deals: deliveries, delivery_updates and delivery_stages (REC-08, REC-09,
REC-10), with the five starting stage names added by "Sample data".

No delivery is made for deals already won: a delivery starts when someone assigns a project
manager (decision 21). On Postgres the new tables get row-level security, as 0004 gave the
tables of its time, and the browser roles get no grants on them (AUTH-08). 0004's default
privileges already keep grants off new tables; row-level security is per table.

Revision ID: 0005
Revises: 0004
"""

from datetime import datetime

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

SAMPLE_USER_ID = "sample-data"
STARTING_DELIVERY_STAGES = ("Planning", "Design", "Build", "Test", "Handover")
TABLES = ("deliveries", "delivery_stages", "delivery_updates")
BROWSER_ROLES = ("anon", "authenticated")


def _who(table: str, columns: tuple[str, ...] = ("created_by", "updated_by")) -> list[sa.Column]:
    return [
        sa.Column(
            column,
            sa.String(64),
            sa.ForeignKey("users.id", ondelete="RESTRICT", name=f"fk_{table}_{column}"),
            nullable=False,
        )
        for column in columns
    ]


def _create_tables() -> sa.Table:
    op.create_table(
        "deliveries",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column(
            "deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="RESTRICT"), nullable=False
        ),
        sa.Column("project_manager", sa.Text, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        *_who("deliveries"),
        sa.UniqueConstraint("deal_id", name="uq_deliveries_deal_id"),
    )
    stages = op.create_table(
        "delivery_stages",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("name_key", sa.Text, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        *_who("delivery_stages", ("created_by",)),
        sa.UniqueConstraint("name_key", name="uq_delivery_stages_name_key"),
    )
    op.create_table(
        "delivery_updates",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column("is_active", sa.Boolean, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        *_who("delivery_updates"),
        sa.Column(
            "delivery_id",
            sa.Integer,
            sa.ForeignKey("deliveries.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "delivery_stage_id",
            sa.Integer,
            sa.ForeignKey("delivery_stages.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("percent_complete", sa.Integer, nullable=False),
        sa.Column("reported_on", sa.Date, nullable=False),
        sa.CheckConstraint(
            "percent_complete BETWEEN 0 AND 100", name="ck_delivery_updates_percent_complete"
        ),
    )
    op.create_index("ix_delivery_updates_is_active", "delivery_updates", ["is_active"])
    op.create_index("ix_delivery_updates_delivery_id", "delivery_updates", ["delivery_id"])
    return stages


def _lock_down() -> None:
    for table in TABLES:
        op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY")
    for role in BROWSER_ROLES:
        statements = [f"REVOKE ALL ON public.{table} FROM {role};" for table in TABLES]
        statements += [
            f"REVOKE ALL ON SEQUENCE public.{table}_id_seq FROM {role};" for table in TABLES
        ]
        op.execute(
            f"DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{role}') THEN "
            + " ".join(statements)
            + " END IF; END $$;"
        )


def upgrade() -> None:
    stages = _create_tables()
    stamp = datetime.now().replace(microsecond=0)
    op.bulk_insert(
        stages,
        [
            {
                "name": name,
                "name_key": name.lower(),
                "created_at": stamp,
                "created_by": SAMPLE_USER_ID,
            }
            for name in STARTING_DELIVERY_STAGES
        ],
    )
    if op.get_context().dialect.name == "postgresql":
        _lock_down()


def downgrade() -> None:
    op.drop_table("delivery_updates")
    op.drop_table("delivery_stages")
    op.drop_table("deliveries")
