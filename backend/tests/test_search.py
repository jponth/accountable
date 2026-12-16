import pytest
from sqlalchemy.dialects import postgresql

from backend.app.db import organizations
from backend.app.routers.search import matches

from .search_cases import CASES


def _names(results, kind):
    return [r["name"] for r in results[kind]]


def test_short_query_returns_nothing(client, make):
    """SRCH-02"""
    make.org(name="Acme")
    for q in ("", "a", " a "):
        assert client.get(f"/api/search?q={q}").json() == {
            "organizations": [],
            "contacts": [],
            "deals": [],
        }


def test_matches_each_type(client, make):
    """SRCH-02"""
    acme = make.org(name="Acme Widgets")
    make.contact(name="Jane Doe", email="jane@acme.io", organization_id=acme)
    make.contact(name="Bob Acme-Smith")
    make.deal(acme, name="Rollout")
    other = make.org(name="Zeta")
    make.deal(other, name="Acme referral")

    r = client.get("/api/search?q=ACME").json()
    assert _names(r, "organizations") == ["Acme Widgets"]
    assert sorted(_names(r, "contacts")) == ["Bob Acme-Smith", "Jane Doe"]  # name or email
    assert sorted(_names(r, "deals")) == ["Acme referral", "Rollout"]  # name or org name
    assert r["deals"][1]["organization_name"] == "Acme Widgets"


def test_limit_and_inactive(client, make):
    """SRCH-02, SRCH-03"""
    for _ in range(7):
        make.org(name="Bulk Org")
    hidden = make.org(name="Bulk Hidden")
    client.post(f"/api/organizations/{hidden}/deactivate")
    r = client.get("/api/search?q=bulk").json()
    assert len(r["organizations"]) == 5
    assert "Bulk Hidden" not in _names(r, "organizations")


def test_wildcards_are_literal(client, make):
    make.org(name="100% Cotton")
    make.org(name="Plain")
    assert _names(client.get("/api/search?q=0%25").json(), "organizations") == ["100% Cotton"]
    assert client.get("/api/search?q=__").json()["organizations"] == []


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.__name__)
def test_search_case(client, make, case):
    """SRCH-02, SRCH-03, SRCH-06"""
    case(client, make)


def test_postgres_gets_lower_like_lower_not_ilike():
    """SRCH-06, decision 19: the same SQL on both databases."""
    sql = str(matches(organizations.c.name, "Ac%").compile(dialect=postgresql.dialect()))
    assert sql.startswith("lower(organizations.name) LIKE lower(")
    assert "ILIKE" not in sql.upper()
