"""The migrations, the sample data and the main API routes on a real Postgres (NFR-06, SEED-01).
Runs only when ACCOUNTABLE_TEST_POSTGRES_URL points at a throwaway database, which this test
empties; skipped otherwise, and always in CI. Never point it at Supabase.

    ACCOUNTABLE_TEST_POSTGRES_URL=postgresql://postgres@localhost:5432/scratch \\
        uv run pytest backend/tests/test_postgres.py backend/tests/test_search_postgres.py
"""

import os
from datetime import datetime

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import Engine, select, text

from backend.app import db, seed
from backend.app.auth import record_user
from backend.app.db import SAMPLE_USER_ID
from backend.app.settings import postgres_url

from .conftest import ALEX, _client

URL = os.environ.get("ACCOUNTABLE_TEST_POSTGRES_URL")
pytestmark = pytest.mark.skipif(not URL, reason="ACCOUNTABLE_TEST_POSTGRES_URL isn't set")

NOW = datetime(2026, 3, 15, 12, 0)


def _empty(engine: Engine) -> None:
    with engine.begin() as conn:
        conn.exec_driver_sql("DROP SCHEMA public CASCADE")
        conn.exec_driver_sql("CREATE SCHEMA public")


@pytest.fixture
def pg_engine(monkeypatch):
    assert URL
    assert "supabase" not in URL, "This test empties the database: use a throwaway one"
    engine = db.make_engine(postgres_url(URL))
    _empty(engine)
    monkeypatch.setattr(db, "get_engine", lambda: engine)
    yield engine
    _empty(engine)
    engine.dispose()


def _version(engine: Engine) -> list[str]:
    with engine.connect() as conn:
        return list(conn.execute(text("SELECT version_num FROM alembic_version")).scalars())


def test_migrations_build_an_empty_database(pg_engine):
    """NFR-06: what Supabase gets on the first start matches the table definitions."""
    db.run_migrations(pg_engine)
    assert _version(pg_engine) == ["0002"]
    with pg_engine.connect() as conn:
        assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []
    db.run_migrations(pg_engine)  # every start runs them again
    assert _version(pg_engine) == ["0002"]


def test_migrating_from_the_mvp_credits_rows_to_sample_data(pg_engine):
    """REC-01: rows made before sign-in show as added by Sample data."""
    config = db.alembic_config()
    with pg_engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0001")
    with pg_engine.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO organizations (name, is_active, created_at, updated_at)"
                " VALUES ('Kept Ltd', true, :at, :at)"
            ),
            {"at": NOW},
        )
    db.run_migrations(pg_engine)
    with pg_engine.connect() as conn:
        org = conn.execute(select(db.organizations)).mappings().one()
        assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []
    assert (org["created_by"], org["updated_by"]) == (SAMPLE_USER_ID, SAMPLE_USER_ID)


def test_sample_data_and_the_main_routes(pg_engine, db_file):
    """SEED-01, and the reads and writes that differ most between SQLite and Postgres:
    booleans, dates, the monthly series, returning rows, stage moves and the cascade."""
    db.run_migrations(pg_engine)
    seed.seed(pg_engine)
    record_user(ALEX)
    client = _client(ALEX)
    for path in (
        "/api/organizations",
        "/api/contacts",
        "/api/deals",
        "/api/activities",
        "/api/dashboard",
        "/api/followups",
        "/api/search?q=a",
    ):
        assert client.get(path).status_code == 200, path

    org = client.post("/api/organizations", json={"name": "Postgres Ltd"}).json()
    contact = client.post(
        "/api/contacts", json={"name": "Pat Gres", "organization_id": org["id"]}
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Pg deal",
            "organization_id": org["id"],
            "contact_id": contact["id"],
            "value": 1200,
        },
    ).json()
    moved = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won"})
    assert moved.status_code == 200
    assert moved.json()["close_date"] is not None
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert timeline[0]["created_by_name"] == ALEX.name
    assert client.post(f"/api/organizations/{org['id']}/deactivate").status_code == 200
    assert client.get(f"/api/contacts/{contact['id']}").json()["is_active"] is False
    client.close()
