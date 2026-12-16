"""Supabase's Data API can't read or change any table (AUTH-08).

Supabase serves every table in the public schema through its Data API, to anyone holding the
publishable key, which is public. Depending on the project's settings, new tables are granted
to its browser roles, anon and authenticated. Only the backend may touch the data, so on
Postgres every table gets row-level security with no policies, the browser roles lose their
grants, and tables made later aren't granted to them either. The backend connects as the
tables' owner, which row-level security doesn't apply to. Nothing changes on SQLite.

Revision ID: 0004
Revises: 0003
"""

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

TABLES = ("organizations", "contacts", "deals", "activities", "users", "alembic_version")
SERIAL_TABLES = ("organizations", "contacts", "deals", "activities")
BROWSER_ROLES = ("anon", "authenticated")


def _array(names: tuple[str, ...]) -> str:
    return "ARRAY[" + ", ".join(f"'{name}'" for name in names) + "]"


LOCK_DOWN = f"""
DO $$
DECLARE
    t text;
    r text;
    s text;
    k text;
BEGIN
    FOREACH t IN ARRAY {_array(TABLES)} LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    END LOOP;
    FOREACH r IN ARRAY {_array(BROWSER_ROLES)} LOOP
        CONTINUE WHEN NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r);
        FOREACH t IN ARRAY {_array(TABLES)} LOOP
            EXECUTE format('REVOKE ALL ON public.%I FROM %I', t, r);
        END LOOP;
        FOREACH t IN ARRAY {_array(SERIAL_TABLES)} LOOP
            s := pg_get_serial_sequence(format('public.%I', t), 'id');
            CONTINUE WHEN s IS NULL;
            EXECUTE format('REVOKE ALL ON SEQUENCE %s FROM %I', s, r);
        END LOOP;
        FOREACH k IN ARRAY ARRAY['TABLES', 'SEQUENCES'] LOOP
            EXECUTE format(
                'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON %s FROM %I', k, r
            );
        END LOOP;
    END LOOP;
END $$;
"""


def upgrade() -> None:
    if op.get_context().dialect.name != "postgresql":
        return
    op.execute(LOCK_DOWN)


def downgrade() -> None:
    if op.get_context().dialect.name != "postgresql":
        return
    for table in TABLES:
        op.execute(f"ALTER TABLE public.{table} DISABLE ROW LEVEL SECURITY")
