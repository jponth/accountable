import io
from datetime import datetime

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import Engine, insert, inspect, select, text

from backend.app import db
from backend.app.db import SAMPLE_USER_ID

NOW = datetime(2026, 3, 15, 12, 0)


def _version(engine: Engine) -> list[str]:
    with engine.connect() as conn:
        return [r[0] for r in conn.execute(text("SELECT version_num FROM alembic_version"))]


@pytest.fixture(scope="module")
def migrated(tmp_path_factory):
    """One empty SQLite file, migrated once for the whole module (NFR-11)."""
    engine = db.make_engine(tmp_path_factory.mktemp("migrated") / "new.db")
    db.run_migrations(engine)
    yield engine
    engine.dispose()


def test_an_empty_database_matches_the_table_definitions(migrated):
    """REC-01, REC-07: the migrations build exactly what db.py describes."""
    with migrated.connect() as conn:
        assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []
    assert _version(migrated) == ["0005"]


def _schema(engine: Engine) -> dict[str, list[tuple]]:
    found = inspect(engine)
    return {
        table: [(c["name"], str(c["type"]), c["nullable"]) for c in found.get_columns(table)]
        for table in found.get_table_names()
    }


def test_running_them_again_changes_nothing(migrated):
    """NFR-06: they run at every start."""
    before = _schema(migrated)
    db.run_migrations(migrated)
    assert _schema(migrated) == before
    assert _version(migrated) == ["0005"]


def test_the_sample_data_user_is_made(migrated):
    """REC-07, SEED-13"""
    with migrated.connect() as conn:
        names = conn.execute(select(db.users.c.name).where(db.users.c.id == SAMPLE_USER_ID))
        assert names.scalars().all() == ["Sample data"]


@pytest.fixture
def mvp_file(tmp_path):
    """A local file as the MVP made it: its tables and some rows, but no migration version."""
    engine = db.make_engine(tmp_path / "mvp.db")
    config = db.alembic_config()
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0001")
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE alembic_version"))
        conn.execute(
            text(
                "INSERT INTO organizations (id, name, is_active, created_at, updated_at)"
                " VALUES (1, 'Kept Ltd', 1, :at, :at)"
            ),
            {"at": NOW.isoformat(" ")},
        )
        conn.execute(
            text(
                "INSERT INTO contacts (id, name, status, organization_id, is_active,"
                " created_at, updated_at) VALUES (1, 'Kept Person', 'lead', 1, 1, :at, :at)"
            ),
            {"at": NOW.isoformat(" ")},
        )
    yield engine
    engine.dispose()


def test_an_mvp_file_is_stamped_and_keeps_its_rows(mvp_file):
    """REC-01, NFR-06: rows made before sign-in show as added by Sample data."""
    db.run_migrations(mvp_file)
    assert _version(mvp_file) == ["0005"]
    with mvp_file.connect() as conn:
        org = conn.execute(select(db.organizations)).mappings().one()
        contact = conn.execute(select(db.contacts)).mappings().one()
    assert org["name"] == "Kept Ltd"
    assert contact["organization_id"] == 1
    for row in (org, contact):
        assert (row["created_by"], row["updated_by"]) == (SAMPLE_USER_ID, SAMPLE_USER_ID)
    with mvp_file.connect() as conn:
        assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []
        # Foreign keys still hold after the tables were copied
        assert conn.exec_driver_sql("PRAGMA foreign_key_check").all() == []
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1


def test_records_need_a_user_after_migrating(migrated):
    """REC-01: created_by is required and must name a user."""
    from sqlalchemy.exc import IntegrityError

    values = {"name": "x", "is_active": True, "created_at": NOW, "updated_at": NOW}
    with pytest.raises(IntegrityError), migrated.begin() as conn:
        conn.execute(insert(db.organizations).values(values))
    with pytest.raises(IntegrityError), migrated.begin() as conn:
        conn.execute(
            insert(db.organizations).values(**values, created_by="nobody", updated_by="nobody")
        )


def test_migrations_compile_for_postgres():
    """NFR-06: the SQL for Supabase's Postgres, written without a database."""
    buffer = io.StringIO()
    config = db.alembic_config("postgresql+psycopg://user@localhost/accountable")
    config.output_buffer = buffer
    command.upgrade(config, "head", sql=True)
    sql = buffer.getvalue()
    assert "CREATE TABLE organizations" in sql
    assert "CREATE TABLE users" in sql
    assert "ALTER TABLE organizations ADD COLUMN created_by VARCHAR(64)" in sql
    assert "ALTER TABLE activities ALTER COLUMN updated_by SET NOT NULL" in sql
    assert "ADD CONSTRAINT fk_deals_created_by FOREIGN KEY(created_by) REFERENCES users" in sql
    assert "INSERT INTO users" in sql
    assert "UPDATE alembic_version SET version_num='0002'" in sql
    for table in ("deliveries", "delivery_stages", "delivery_updates"):
        assert f"CREATE TABLE {table}" in sql
        assert f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY" in sql
        assert f"REVOKE ALL ON public.{table} FROM anon" in sql
    assert "INSERT INTO delivery_stages" in sql


def _stage_names(engine: Engine) -> list[str]:
    with engine.connect() as conn:
        query = select(db.delivery_stages.c.name).order_by(db.delivery_stages.c.id)
        return list(conn.execute(query).scalars())


def test_running_them_again_adds_the_starting_stage_names_once(migrated):
    """REC-10, NFR-06"""
    db.run_migrations(migrated)
    assert _stage_names(migrated) == list(db.STARTING_DELIVERY_STAGES)


def test_deals_already_won_get_no_delivery(tmp_path):
    """Decision 21: 0005 makes no delivery for a deal won before it; it shows as Not started."""
    engine = db.make_engine(tmp_path / "won.db")
    config = db.alembic_config()
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0004")
    stamp = {"created_at": NOW, "updated_at": NOW, "created_by": SAMPLE_USER_ID}
    with engine.begin() as conn:
        conn.execute(
            insert(db.organizations).values(
                id=1, name="Won Ltd", is_active=True, **stamp, updated_by=SAMPLE_USER_ID
            )
        )
        conn.execute(
            insert(db.deals).values(
                name="Won deal",
                organization_id=1,
                stage="won",
                value=100,
                probability=100,
                position=1,
                is_active=True,
                updated_by=SAMPLE_USER_ID,
                **stamp,
            )
        )
    db.run_migrations(engine)
    with engine.connect() as conn:
        assert conn.execute(select(db.deliveries)).all() == []
    assert _stage_names(engine) == list(db.STARTING_DELIVERY_STAGES)
    engine.dispose()
