import os

# NFR-10: the tests always run in local mode, whatever .env holds. Set before the app loads.
os.environ["ACCOUNTABLE_LOCAL"] = "1"
os.environ.pop("RENDER", None)

from datetime import date, datetime  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from backend.app import clock, db, rules  # noqa: E402
from backend.app.auth import LOCAL_USERS, User, local_token, record_user  # noqa: E402
from backend.app.settings import reset_settings  # noqa: E402

reset_settings()

ALEX = LOCAL_USERS["alex@example.com"]
SAM = LOCAL_USERS["sam@example.com"]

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
    for user in (ALEX, SAM):
        record_user(user)
    return engine


def _client(user: User | None) -> TestClient:
    """A client for the app. Not entered with `with`, so the app's startup (migrations, and
    the seed on an empty database) doesn't run: the `engine` fixture has made the tables."""
    from backend.app.main import app

    headers = {"Authorization": f"Bearer {local_token(user)}"} if user else {}
    return TestClient(app, headers=headers)


@pytest.fixture
def client(engine):
    """Signed in as Alex."""
    test_client = _client(ALEX)
    yield test_client
    test_client.close()


@pytest.fixture
def client_as(engine):
    """client_as(SAM) is a client signed in as Sam."""
    made: list[TestClient] = []

    def make(user: User) -> TestClient:
        made.append(_client(user))
        return made[-1]

    yield make
    for test_client in made:
        test_client.close()


@pytest.fixture
def anon_client(engine):
    """Not signed in."""
    test_client = _client(None)
    yield test_client
    test_client.close()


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

    def __init__(self, engine, user: User = ALEX):
        self.engine = engine
        self.user_id = user.id
        self._n = 0

    def _name(self, prefix: str) -> str:
        self._n += 1
        return f"{prefix} {self._n}"

    def org(self, **kw) -> int:
        with self.engine.begin() as conn:
            return rules.create_organization(
                conn, {"name": self._name("Org"), **kw}, user_id=self.user_id
            )

    def contact(self, **kw) -> int:
        with self.engine.begin() as conn:
            return rules.create_contact(
                conn, {"name": self._name("Contact"), **kw}, user_id=self.user_id
            )

    def deal(self, organization_id: int | None = None, **kw) -> int:
        if organization_id is None:
            organization_id = self.org()
        data = {"name": self._name("Deal"), "organization_id": organization_id, "value": 1000, **kw}
        with self.engine.begin() as conn:
            return rules.create_deal(conn, _parse_dates(data), user_id=self.user_id)

    def activity(self, **kw) -> int:
        data = {"type": "note", "description": self._name("Activity"), **kw}
        with self.engine.begin() as conn:
            return rules.log_activity(conn, _parse_dates(data), user_id=self.user_id)

    def delivery(self, deal_id: int, project_manager: str = "Raj Okafor") -> int:
        """Assign a project manager, which starts the deal's delivery."""
        with self.engine.begin() as conn:
            return rules.set_project_manager(conn, deal_id, project_manager, user_id=self.user_id)

    def delivery_update(
        self, deal_id: int, percent: int, reported_on: str = "2026-03-01", stage: str = "Build"
    ) -> int:
        data = {
            "stage": stage,
            "percent_complete": percent,
            "reported_on": date.fromisoformat(reported_on),
        }
        with self.engine.begin() as conn:
            return rules.add_update(conn, deal_id, data, user_id=self.user_id)

    def row(self, table, record_id: int):
        from sqlalchemy import select

        with self.engine.connect() as conn:
            return conn.execute(select(table).where(table.c.id == record_id)).mappings().first()

    def move(self, deal_id, stage, before_id=None, after_id=None):
        with self.engine.begin() as conn:
            rules.move_deal(conn, deal_id, stage, before_id, after_id, user_id=self.user_id)


@pytest.fixture
def make(engine):
    return Factory(engine)
