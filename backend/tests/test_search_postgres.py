"""The search cases on a real Postgres (SRCH-06). Runs only when ACCOUNTABLE_TEST_POSTGRES_URL
points at a throwaway database, which this test empties; skipped otherwise, and always in CI.

    ACCOUNTABLE_TEST_POSTGRES_URL=postgresql://postgres@localhost:5432/scratch \\
        uv run pytest backend/tests/test_search_postgres.py
"""

import os

import pytest

from backend.app import db
from backend.app.auth import record_user
from backend.app.settings import postgres_url

from .conftest import ALEX, SAM, Factory, _client
from .search_cases import CASES

URL = os.environ.get("ACCOUNTABLE_TEST_POSTGRES_URL")
pytestmark = pytest.mark.skipif(not URL, reason="ACCOUNTABLE_TEST_POSTGRES_URL isn't set")


@pytest.fixture
def pg_engine(monkeypatch):
    assert URL
    engine = db.make_engine(postgres_url(URL))
    db.drop_all(engine)
    db.create_all(engine)
    monkeypatch.setattr(db, "get_engine", lambda: engine)
    for user in (ALEX, SAM):
        record_user(user)
    yield engine
    db.drop_all(engine)
    engine.dispose()


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.__name__)
def test_search_case_on_postgres(pg_engine, db_file, case):
    """SRCH-06, decision 19"""
    client = _client(ALEX)
    case(client, Factory(pg_engine))
    client.close()
