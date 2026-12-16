import pytest

from .conftest import PINNED_TODAY


def _fields(response):
    return {tuple(e["loc"])[-1] for e in response.json()["detail"]}


def test_create_defaults(client, make):
    """REC-04, RULE-01"""
    org = make.org()
    r = client.post("/api/deals", json={"name": "Big", "organization_id": org, "value": 1000})
    assert r.status_code == 201
    body = r.json()
    assert body["stage"] == "new"
    assert body["probability"] == 10
    assert body["expected_revenue"] == 100
    assert body["close_date"] is None


@pytest.mark.parametrize(
    "body, field",
    [
        ({"organization_id": 1, "value": 1}, "name"),
        ({"name": "x", "value": 1}, "organization_id"),
        ({"name": "x", "organization_id": 1}, "value"),
        ({"name": "x", "organization_id": 1, "value": -5}, "value"),
        ({"name": "x", "organization_id": 1, "value": 1_000_000_001}, "value"),
        ({"name": "x", "organization_id": 1, "value": 5, "probability": 101}, "probability"),
        ({"name": "x", "organization_id": 1, "value": 5, "probability": -1}, "probability"),
        ({"name": "x", "organization_id": 1, "value": 5, "stage": "maybe"}, "stage"),
        ({"name": "x", "organization_id": 999, "value": 5}, "organization_id"),
        ({"name": "x", "organization_id": 1, "value": 5, "contact_id": 999}, "contact_id"),
    ],
)
def test_validation(client, make, body, field):
    """REC-04"""
    make.org()
    r = client.post("/api/deals", json=body)
    assert r.status_code == 422
    assert field in _fields(r)


@pytest.mark.parametrize(
    "method, path",
    [
        ("get", "/api/deals/999"),
        ("patch", "/api/deals/999"),
        ("post", "/api/deals/999/move"),
        ("post", "/api/deals/999/deactivate"),
        ("post", "/api/deals/999/reactivate"),
    ],
)
def test_unknown_id_is_404(client, method, path):
    kwargs = {"json": {"stage": "new"}} if method in ("patch",) or path.endswith("move") else {}
    assert getattr(client, method)(path, **kwargs).status_code == 404


def test_list_expected_revenue_and_late_flag(client, make):
    """DEAL-01, DEAL-02, RULE-06, RULE-07"""
    org = make.org()
    late = make.deal(org, stage="proposal", value=2550, close_date="2026-03-14")
    due_today = make.deal(org, stage="proposal", value=100, close_date=PINNED_TODAY)
    won_past = make.deal(org, stage="negotiation", close_date="2026-01-01")
    make.move(won_past, "won")
    client.patch(f"/api/deals/{won_past}", json={"close_date": "2026-01-01"})
    deals = {d["id"]: d for d in client.get("/api/deals").json()}
    assert deals[late]["is_late"] is True
    assert deals[late]["expected_revenue"] == 1275
    assert deals[due_today]["is_late"] is False
    assert deals[won_past]["is_late"] is False
    assert {
        "organization_name",
        "contact_name",
        "stage",
        "value",
        "probability",
        "close_date",
    } <= set(deals[late])


def test_list_hides_inactive(client, make):
    """RULE-15"""
    keep = make.deal()
    hide = make.deal()
    client.post(f"/api/deals/{hide}/deactivate")
    assert {d["id"] for d in client.get("/api/deals").json()} == {keep}
    assert {d["id"] for d in client.get("/api/deals?include_inactive=true").json()} == {keep, hide}


def test_move_endpoint(client, make):
    """RULE-01, RULE-02, RULE-09"""
    org = make.org()
    a = make.deal(org, stage="proposal")
    mover = make.deal(org, stage="new")
    r = client.post(
        f"/api/deals/{mover}/move", json={"stage": "proposal", "before_id": a, "after_id": None}
    )
    assert r.status_code == 200
    assert r.json()["stage"] == "proposal"
    assert r.json()["probability"] == 50
    assert r.json()["position"] > client.get(f"/api/deals/{a}").json()["position"]
    timeline = client.get(f"/api/deals/{mover}").json()["timeline"]
    assert timeline[0]["description"] == "Moved from New to Proposal"
    bad = client.post(f"/api/deals/{mover}/move", json={"stage": "new", "before_id": a})
    assert bad.status_code == 422
    assert "before_id" in _fields(bad)


def test_patch_hand_probability(client, make):
    """RULE-01"""
    deal = make.deal(stage="proposal")
    r = client.patch(f"/api/deals/{deal}", json={"probability": 65})
    assert r.json()["probability"] == 65
    r = client.patch(f"/api/deals/{deal}", json={"stage": "negotiation", "probability": 65})
    assert r.json()["probability"] == 75
    assert client.patch(f"/api/deals/{deal}", json={"value": None}).status_code == 422


def test_detail_links_and_timeline(client, make):
    """DEAL-03, TL-01, RULE-13"""
    org = make.org(name="Deal Org")
    contact = make.contact(organization_id=org, name="Main Person")
    deal = make.deal(org, contact_id=contact, stage="new")
    make.move(deal, "qualified")
    note = make.activity(deal_id=deal, occurred_at="2026-03-15T15:00:00")
    detail = client.get(f"/api/deals/{deal}").json()
    assert detail["organization_name"] == "Deal Org"
    assert detail["contact_name"] == "Main Person"
    assert detail["contact_status"] == "lead"
    assert [a["id"] for a in detail["timeline"]][0] == note
    assert detail["timeline"][1]["type"] == "stage_change"

    client.post(f"/api/contacts/{contact}/deactivate")
    # The note links the (now inactive) main contact too, so it no longer shows.
    assert note not in [a["id"] for a in client.get(f"/api/deals/{deal}").json()["timeline"]]


def test_a_billion_dollar_deal_saves(client, make):
    """REC-04: the largest value allowed."""
    org = make.org()
    body = {"name": "Big one", "organization_id": org, "value": 1_000_000_000, "probability": 75}
    response = client.post("/api/deals", json=body)
    assert response.status_code == 201
    assert response.json()["expected_revenue"] == 750_000_000
