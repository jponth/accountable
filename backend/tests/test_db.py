from datetime import datetime

import pytest
from sqlalchemy import insert, select
from sqlalchemy.exc import IntegrityError

from backend.app import db

NOW = datetime(2026, 3, 15, 12, 0)


def _stamp(**kw):
    return {"created_at": NOW, "updated_at": NOW, **kw}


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


def test_is_new_database(db_file):
    engine = db.get_engine()
    assert db.is_new_database(engine)
    db.create_all(engine)
    assert not db.is_new_database(engine)
