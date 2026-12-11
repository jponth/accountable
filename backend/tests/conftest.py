from datetime import date, datetime

import pytest

from backend.app import clock, db, rules

PINNED_TODAY = date(2026, 3, 15)


@pytest.fixture(autouse=True)
def pinned_today():
    clock.pin(PINNED_TODAY)
    yield PINNED_TODAY
    clock.pin(None)


@pytest.fixture
def db_file(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    db.reset_engine()
    yield path
    db.reset_engine()


@pytest.fixture
def engine(db_file):
    engine = db.get_engine()
    db.create_all(engine)
    return engine


@pytest.fixture
def client(engine):
    from fastapi.testclient import TestClient

    from backend.app.main import app

    with TestClient(app) as test_client:
        yield test_client


def _parse_dates(data: dict) -> dict:
    """Let tests write dates as ISO strings."""
    out = dict(data)
    for key in ("occurred_at",):
        if isinstance(out.get(key), str):
            out[key] = datetime.fromisoformat(out[key])
    for key in ("follow_up_date", "close_date"):
        if isinstance(out.get(key), str):
            out[key] = date.fromisoformat(out[key])
    return out


class Factory:
    """Small helpers for building records in tests."""

    def __init__(self, engine):
        self.engine = engine
        self._n = 0

    def _name(self, prefix: str) -> str:
        self._n += 1
        return f"{prefix} {self._n}"

    def org(self, **kw) -> int:
        with self.engine.begin() as conn:
            return rules.create_organization(conn, {"name": self._name("Org"), **kw})

    def contact(self, **kw) -> int:
        with self.engine.begin() as conn:
            return rules.create_contact(conn, {"name": self._name("Contact"), **kw})

    def deal(self, organization_id: int | None = None, **kw) -> int:
        if organization_id is None:
            organization_id = self.org()
        data = {"name": self._name("Deal"), "organization_id": organization_id, "value": 1000, **kw}
        with self.engine.begin() as conn:
            return rules.create_deal(conn, _parse_dates(data))

    def activity(self, **kw) -> int:
        data = {"type": "note", "description": self._name("Activity"), **kw}
        with self.engine.begin() as conn:
            return rules.log_activity(conn, _parse_dates(data))

    def row(self, table, record_id: int):
        from sqlalchemy import select

        with self.engine.connect() as conn:
            return conn.execute(select(table).where(table.c.id == record_id)).mappings().first()

    def move(self, deal_id, stage, before_id=None, after_id=None):
        with self.engine.begin() as conn:
            rules.move_deal(conn, deal_id, stage, before_id, after_id)


@pytest.fixture
def make(engine):
    return Factory(engine)
