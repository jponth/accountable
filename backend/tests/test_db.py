from datetime import datetime

import pytest
from sqlalchemy import insert, select
from sqlalchemy.exc import IntegrityError

from backend.app import db

from .conftest import ALEX

NOW = datetime(2026, 3, 15, 12, 0)


def _stamp(**kw):
    return {
        "created_at": NOW,
        "updated_at": NOW,
        "created_by": ALEX.id,
        "updated_by": ALEX.id,
        **kw,
    }


def test_foreign_keys_are_on(engine):
    """REC-04: a deal with an unknown organization is refused."""
    with engine.connect() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            insert(db.deals).values(
                _stamp(
                    name="x", organization_id=999, stage="new", value=1, probability=10, position=1
                )
            )
        )


@pytest.fixture
def org_id(engine):
    with engine.begin() as conn:
        return conn.execute(
            insert(db.organizations).values(_stamp(name="Acme"))
        ).inserted_primary_key[0]


@pytest.mark.parametrize(
    "overrides",
    [
        {"stage": "maybe"},
        {"value": -1},
        {"probability": 101},
        {"probability": -1},
    ],
)
def test_deal_checks(engine, org_id, overrides):
    """REC-04: CHECKs refuse a bad stage, a negative value and a probability out of range."""
    values = _stamp(
        name="x", organization_id=org_id, stage="new", value=1, probability=10, position=1
    )
    values.update(overrides)
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(db.deals).values(values))


def test_contact_status_check(engine):
    """REC-03: a bad status is refused."""
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(db.contacts).values(_stamp(name="x", status="vip")))


def test_activity_checks(engine, org_id):
    """REC-06: a bad type, or an activity with neither contact nor deal, is refused."""
    with engine.begin() as conn:
        contact_id = conn.execute(
            insert(db.contacts).values(_stamp(name="c", status="lead"))
        ).inserted_primary_key[0]
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            insert(db.activities).values(
                _stamp(type="meeting", contact_id=contact_id, description="x", occurred_at=NOW)
            )
        )
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            insert(db.activities).values(_stamp(type="note", description="x", occurred_at=NOW))
        )


def test_data_survives_a_restart(engine, db_file):
    """REC-01: a second engine on the same file sees rows written by the first."""
    with engine.begin() as conn:
        conn.execute(insert(db.organizations).values(_stamp(name="Persisted Ltd")))
    engine.dispose()
    second = db.make_engine(db_file)
    with second.connect() as conn:
        names = conn.execute(select(db.organizations.c.name)).scalars().all()
    assert names == ["Persisted Ltd"]
    second.dispose()


def test_has_organizations(engine):
    assert not db.has_organizations(engine)
    with engine.begin() as conn:
        conn.execute(insert(db.organizations).values(_stamp(name="Acme")))
    assert db.has_organizations(engine)


def test_record_needs_a_known_user(engine):
    """REC-01: created_by and updated_by point at users, and both are required."""
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(db.organizations).values(_stamp(name="x", created_by="nobody")))
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(db.organizations).values(_stamp(name="x", updated_by=None)))


def test_users_table(engine):
    """REC-07: id, name, email and last_seen_at."""
    assert set(db.users.c.keys()) == {"id", "name", "email", "last_seen_at"}
    for table in (db.organizations, db.contacts, db.deals, db.activities):
        assert {"created_by", "updated_by"} <= set(table.c.keys())


def test_a_missing_data_folder_is_made(tmp_path, monkeypatch):
    """NFR-01: the first start on a fresh checkout, before data/ exists."""
    path = tmp_path / "not-yet" / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    db.reset_engine()
    with db.get_engine().connect():
        pass
    assert path.exists()
    db.reset_engine()


def test_postgres_never_prepares_statements(monkeypatch):
    """Supabase's transaction pooler breaks prepared statements, so psycopg mustn't make any."""
    seen = {}

    def fake_create_engine(url, **kwargs):
        seen.update(url=url, **kwargs)

    monkeypatch.setattr(db, "create_engine", fake_create_engine)
    db.make_engine("postgresql+psycopg://u:p@pooler.supabase.com:6543/postgres")
    assert seen["connect_args"] == {"prepare_threshold": None}
    assert seen["pool_pre_ping"] is True
