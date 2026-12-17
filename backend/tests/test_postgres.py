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
from sqlalchemy.exc import ProgrammingError

from backend.app import db, seed
from backend.app.auth import record_user, user_from_claims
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
    assert _version(pg_engine) == ["0005"]
    with pg_engine.connect() as conn:
        assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []
    db.run_migrations(pg_engine)  # every start runs them again
    assert _version(pg_engine) == ["0005"]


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


# ---------------------------------------------------------------- Supabase's browser roles

BROWSER_ROLES = ("anon", "authenticated")


def _like_supabase(engine: Engine) -> None:
    """The browser roles, granted every new table, as on a Supabase project that exposes them."""
    with engine.begin() as conn:
        for role in BROWSER_ROLES:
            conn.exec_driver_sql(
                f"DO $$ BEGIN CREATE ROLE {role} NOLOGIN; "
                "EXCEPTION WHEN duplicate_object THEN NULL; END $$"
            )
            conn.exec_driver_sql(f"GRANT USAGE ON SCHEMA public TO {role}")
            conn.exec_driver_sql(
                f"ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO {role}"
            )
            conn.exec_driver_sql(
                f"ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO {role}"
            )


def _as_role(engine: Engine, role: str, sql: str):
    with engine.begin() as conn:
        conn.exec_driver_sql(f"SET LOCAL ROLE {role}")
        return conn.exec_driver_sql(sql).all()


@pytest.mark.parametrize("role", BROWSER_ROLES)
def test_the_browser_roles_can_touch_no_table(pg_engine, db_file, role):
    """AUTH-08: Supabase's Data API, which anyone with the public key can call, gets nothing,
    while the backend works as before."""
    _like_supabase(pg_engine)
    db.run_migrations(pg_engine)
    seed.seed(pg_engine)
    # Every table, so one added later without row-level security fails here
    for table in [*db.metadata.tables, "alembic_version"]:
        with pytest.raises(ProgrammingError, match="permission denied"):
            _as_role(pg_engine, role, f"SELECT * FROM {table}")
        with pytest.raises(ProgrammingError, match="permission denied"):
            _as_role(pg_engine, role, f"DELETE FROM {table}")
    # Even if someone grants a table again, row-level security shows no rows
    for table in [*db.metadata.tables, "alembic_version"]:
        with pg_engine.begin() as conn:
            conn.exec_driver_sql(f"GRANT SELECT ON {table} TO {role}")
        assert _as_role(pg_engine, role, f"SELECT * FROM {table}") == [], table
    # A table made later isn't granted to the browser roles either
    with pg_engine.begin() as conn:
        conn.exec_driver_sql("CREATE TABLE later (id int)")
    with pytest.raises(ProgrammingError, match="permission denied"):
        _as_role(pg_engine, role, "SELECT * FROM later")
    record_user(ALEX)
    assert _client(ALEX).get("/api/organizations").status_code == 200


@pytest.mark.parametrize(
    "claims",
    [
        {
            "sub": "long-name",
            "email": "jo@example.com",
            "user_metadata": {"display_name": "J" * 300},
        },
        {"sub": "long-email", "email": "j" * 300 + "@example.com"},
    ],
    ids=["display name", "email instead of a name"],
)
def test_a_long_name_or_email_is_kept(pg_engine, claims):
    """REC-07, decision 17: Supabase limits neither, so Postgres mustn't either."""
    db.run_migrations(pg_engine)
    user = user_from_claims(claims)
    record_user(user)
    with pg_engine.connect() as conn:
        row = conn.execute(select(db.users).where(db.users.c.id == user.id)).mappings().one()
    assert (row["name"], row["email"]) == (user.name, user.email)


def test_billion_dollar_deals_save_and_total(pg_engine, db_file):
    """REC-04, RULE-07, DASH-04, DASH-05: value times probability, and the totals, go past a
    32-bit integer on Postgres without failing the save."""
    db.run_migrations(pg_engine)
    record_user(ALEX)
    client = _client(ALEX)
    org = client.post("/api/organizations", json={"name": "Big Ltd"}).json()
    body = {"organization_id": org["id"], "value": 1_000_000_000, "probability": 75}
    for n in range(3):
        response = client.post("/api/deals", json={**body, "name": f"Big {n}"})
        assert response.status_code == 201, response.text
        assert response.json()["expected_revenue"] == 750_000_000
    figures = client.get("/api/dashboard").json()
    assert figures["open_pipeline_value"] == 3_000_000_000
    assert figures["expected_revenue"] == 2_250_000_000
    too_big = client.post("/api/deals", json={**body, "name": "Too big", "value": 1_000_000_001})
    assert too_big.status_code == 422


def test_deliveries_on_postgres(pg_engine, db_file):
    """RULE-19, REC-10, NFR-06: the latest update when two share a date, the status in the
    list, and stage names with accented capitals matching as on SQLite."""
    db.run_migrations(pg_engine)
    seed.seed(pg_engine)
    record_user(ALEX)
    client = _client(ALEX)
    for path in (
        "/api/deliveries",
        "/api/deliveries?include_inactive=true",
        "/api/delivery-stages",
    ):
        assert client.get(path).status_code == 200, path
    org = client.post("/api/organizations", json={"name": "Pg Deliveries"}).json()
    body = {"name": "Pg won", "organization_id": org["id"], "value": 100, "stage": "won"}
    deal = client.post("/api/deals", json=body).json()["id"]
    client.put(f"/api/deliveries/{deal}/project-manager", json={"project_manager": "Raj"})
    for stage, percent in (("Étude", 20), ("étude ", 30), ("ÉTUDE", 30)):
        update = {"stage": stage, "percent_complete": percent, "reported_on": "2026-03-01"}
        assert client.post(f"/api/deliveries/{deal}/updates", json=update).status_code == 201
    row = next(r for r in client.get("/api/deliveries").json() if r["id"] == deal)
    assert (row["status"], row["latest_stage"], row["latest_percent"]) == (
        "work_in_progress",
        "Étude",
        30,
    )
    detail = client.get(f"/api/deliveries/{deal}").json()
    assert [u["percent_complete"] for u in detail["updates"]] == [30, 30, 20]
    names = [s["name"] for s in client.get("/api/delivery-stages").json()]
    assert names.count("Étude") == 1
    client.close()
