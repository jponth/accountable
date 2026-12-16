"""A person's name and email with no length limit (REC-07, decision 17).

Names come from Supabase: a display name, or the email when there isn't one, and Supabase
limits neither to the 200 and 254 characters these columns had. Postgres refused a longer one
on every request that person made; SQLite never checks the width, so only Postgres failed.

Revision ID: 0003
Revises: 0002
"""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.alter_column("name", existing_type=sa.String(200), type_=sa.Text, nullable=False)
        batch.alter_column("email", existing_type=sa.String(254), type_=sa.Text, nullable=False)


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.alter_column("name", existing_type=sa.Text, type_=sa.String(200), nullable=False)
        batch.alter_column("email", existing_type=sa.Text, type_=sa.String(254), nullable=False)
