import pytest

from backend.app.db import organizations


def _fields(response):
    return {tuple(e["loc"])[-1] for e in response.json()["detail"]}


def test_create_get_and_patch(client, make):
    """REC-02"""
    r = client.post(
        "/api/organizations", json={"name": "  Acme  ", "website": "", "industry": "Retail"}
    )
    assert r.status_code == 201
    org = r.json()
    assert org["name"] == "Acme"
    assert org["website"] is None  # blank optional text stored as null
    assert org["is_active"] is True
    assert {"id", "created_at", "updated_at"} <= set(org)
    assert make.row(organizations, org["id"])["website"] is None

    r = client.patch(f"/api/organizations/{org['id']}", json={"notes": "Big one", "industry": " "})
    assert r.status_code == 200
    assert r.json()["notes"] == "Big one"
    assert r.json()["industry"] is None
    assert r.json()["name"] == "Acme"


@pytest.mark.parametrize("body", [{}, {"name": ""}, {"name": "   "}])
def test_name_required(client, body):
    """REC-02"""
    r = client.post("/api/organizations", json=body)
    assert r.status_code == 422
    assert "name" in _fields(r)


@pytest.mark.parametrize(
    "typed, stored",
    [
        ("acme.com", "https://acme.com"),
        ("www.acme.com/about", "https://www.acme.com/about"),
        ("localhost:8080", "https://localhost:8080"),
        ("http://acme.com", "http://acme.com"),
        ("https://acme.com", "https://acme.com"),
    ],
)
def test_website_gets_a_scheme(client, make, typed, stored):
    """REC-02: a website without https:// still links out of the app."""
    r = client.post("/api/organizations", json={"name": "Acme", "website": typed})
    assert r.status_code == 201
    assert r.json()["website"] == stored
    org = make.org()
    r = client.patch(f"/api/organizations/{org}", json={"website": typed})
    assert r.json()["website"] == stored


@pytest.mark.parametrize(
    "website",
    ["javascript:alert(1)", "ftp://acme.com", "mailto:a@b.com", "acme dot com", "https://"],
)
def test_website_must_be_a_web_address(client, website):
    """REC-02"""
    r = client.post("/api/organizations", json={"name": "Acme", "website": website})
    assert r.status_code == 422
    assert "website" in _fields(r)


def test_patch_cannot_clear_name(client, make):
    org = make.org()
    r = client.patch(f"/api/organizations/{org}", json={"name": None})
    assert r.status_code == 422
    assert "name" in _fields(r)


@pytest.mark.parametrize(
    "method, path",
    [
        ("get", "/api/organizations/999"),
        ("patch", "/api/organizations/999"),
        ("get", "/api/organizations/999/deactivate-preview"),
        ("post", "/api/organizations/999/deactivate"),
        ("post", "/api/organizations/999/reactivate"),
    ],
)
def test_unknown_id_is_404(client, method, path):
    kwargs = {"json": {}} if method == "patch" else {}
    assert getattr(client, method)(path, **kwargs).status_code == 404


def test_list_counts_and_open_pipeline_value(client, make):
    """ORG-01, RULE-05"""
    org = make.org(name="Counted")
    make.contact(organization_id=org)
    gone = make.contact(organization_id=org)
    client.post(f"/api/contacts/{gone}/deactivate")
    make.deal(org, stage="new", value=1000)
    make.deal(org, stage="proposal", value=2500)
    won = make.deal(org, stage="negotiation", value=9000)
    make.move(won, "won")
    inactive = make.deal(org, value=7000)
    client.post(f"/api/deals/{inactive}/deactivate")

    [row] = [o for o in client.get("/api/organizations").json() if o["id"] == org]
    assert row["contact_count"] == 1
    assert row["open_deal_count"] == 2
    assert row["open_pipeline_value"] == 3500


def test_list_hides_inactive_unless_asked(client, make):
    """RULE-15"""
    keep = make.org()
    hide = make.org()
    client.post(f"/api/organizations/{hide}/deactivate")
    ids = {o["id"] for o in client.get("/api/organizations").json()}
    assert keep in ids and hide not in ids
    ids = {o["id"] for o in client.get("/api/organizations?include_inactive=true").json()}
    assert {keep, hide} <= ids


def test_detail_has_contacts_and_deals(client, make):
    """ORG-02"""
    org = make.org()
    contact = make.contact(organization_id=org)
    deal = make.deal(org, contact_id=contact)
    detail = client.get(f"/api/organizations/{org}").json()
    assert [c["id"] for c in detail["contacts"]] == [contact]
    assert [d["id"] for d in detail["deals"]] == [deal]


def test_preview_deactivate_and_reactivate(client, make):
    """RULE-10, RULE-11, RULE-14"""
    org = make.org()
    contact = make.contact(organization_id=org)
    make.deal(org, stage="proposal", contact_id=contact)
    won = make.deal(org, stage="negotiation")
    make.move(won, "won")
    assert client.get(f"/api/organizations/{org}/deactivate-preview").json() == {
        "contacts": 1,
        "deals": 1,
    }
    assert client.post(f"/api/organizations/{org}/deactivate").json()["is_active"] is False
    assert client.get(f"/api/contacts/{contact}").json()["is_active"] is False
    assert client.get(f"/api/deals/{won}").json()["is_active"] is True
    assert client.post(f"/api/organizations/{org}/reactivate").json()["is_active"] is True
    assert client.get(f"/api/contacts/{contact}").json()["is_active"] is True


def test_no_delete_routes(client):
    """REC-01"""
    for path, item in client.app.openapi()["paths"].items():
        assert "delete" not in item, path
