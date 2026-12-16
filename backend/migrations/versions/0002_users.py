"""Users, and who added and last changed each record (REC-01, REC-07, RULE-16).

Rows that already exist are credited to the "Sample data" user, so a local file keeps its data.

Revision ID: 0002
Revises: 0001
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

RECORD_TABLES = ("organizations", "contacts", "deals", "activities")
WHO_COLUMNS = ("created_by", "updated_by")
SAMPLE_USER = {"id": "sample-data", "name": "Sample data", "email": "sample-data@localhost"}


def upgrade() -> None:
    users = op.create_table(
        "users",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("email", sa.String(254), nullable=False),
        sa.Column("last_seen_at", sa.DateTime),
    )
    op.bulk_insert(users, [SAMPLE_USER])

    for table in RECORD_TABLES:
        with op.batch_alter_table(table) as batch:
            for column in WHO_COLUMNS:
                batch.add_column(sa.Column(column, sa.String(64)))
        record = sa.table(table, *(sa.column(c, sa.String(64)) for c in WHO_COLUMNS))
        op.execute(record.update().values({c: SAMPLE_USER["id"] for c in WHO_COLUMNS}))
        with op.batch_alter_table(table) as batch:
            for column in WHO_COLUMNS:
                batch.alter_column(column, existing_type=sa.String(64), nullable=False)
                batch.create_foreign_key(
                    f"fk_{table}_{column}", "users", [column], ["id"], ondelete="RESTRICT"
                )
