import pytest


def _fields(response):
    return {tuple(e["loc"])[-1] for e in response.json()["detail"]}


def test_create_with_defaults(client, make):
    """REC-03"""
    org = make.org(name="Home Co")
    r = client.post(
        "/api/contacts",
        json={"name": "Ada", "email": "", "phone": "", "job_title": "", "organization_id": org},
    )
    assert r.status_code == 201
    body = r.json()
    assert body["status"] == "lead"
    assert body["email"] is None and body["phone"] is None and body["job_title"] is None
    assert body["organization_name"] == "Home Co"


@pytest.mark.parametrize(
    "body, field",
    [
        ({}, "name"),
        ({"name": "x", "email": "not-an-email"}, "email"),
        ({"name": "x", "status": "vip"}, "status"),
        ({"name": "x", "organization_id": 999}, "organization_id"),
    ],
)
def test_validation(client, body, field):
    """REC-03"""
    r = client.post("/api/contacts", json=body)
    assert r.status_code == 422
    assert field in _fields(r)


@pytest.mark.parametrize(
    "method, path",
    [
        ("get", "/api/contacts/999"),
        ("patch", "/api/contacts/999"),
        ("post", "/api/contacts/999/deactivate"),
        ("post", "/api/contacts/999/reactivate"),
    ],
)
def test_unknown_id_is_404(client, method, path):
    kwargs = {"json": {}} if method == "patch" else {}
    assert getattr(client, method)(path, **kwargs).status_code == 404


def test_status_filter_and_inactive(client, make):
    """CON-02, RULE-15"""
    lead = make.contact(status="lead")
    qualified = make.contact(status="qualified")
    customer = make.contact(status="customer")
    gone = make.contact(status="lead")
    client.post(f"/api/contacts/{gone}/deactivate")

    def ids(query=""):
        return {c["id"] for c in client.get(f"/api/contacts{query}").json()}

    assert ids("?status=lead") == {lead}
    assert ids("?status=qualified") == {qualified}
    assert ids("?status=customer") == {customer}
    assert ids() == {lead, qualified, customer}
    assert ids("?include_inactive=true") == {lead, qualified, customer, gone}
    assert client.get("/api/contacts?status=vip").status_code == 422


def test_patch(client, make):
    contact = make.contact()
    r = client.patch(f"/api/contacts/{contact}", json={"status": "qualified", "email": "a@b.co"})
    assert r.status_code == 200
    assert r.json()["status"] == "qualified"
    assert r.json()["email"] == "a@b.co"
    assert client.patch(f"/api/contacts/{contact}", json={"status": None}).status_code == 422


def test_detail_has_organization_deals_and_timeline(client, make):
    """CON-03, TL-01, RULE-13"""
    org = make.org(name="Linked Ltd")
    contact = make.contact(organization_id=org)
    deal = make.deal(org, contact_id=contact)
    other_deal = make.deal(org, contact_id=contact)
    old = make.activity(contact_id=contact, occurred_at="2026-03-01T09:00:00")
    new = make.activity(contact_id=contact, occurred_at="2026-03-10T09:00:00")
    hidden = make.activity(contact_id=contact, occurred_at="2026-03-11T09:00:00")
    client.post(f"/api/activities/{hidden}/deactivate")
    on_inactive_deal = make.activity(deal_id=other_deal, occurred_at="2026-03-12T09:00:00")
    client.post(f"/api/deals/{other_deal}/deactivate")

    detail = client.get(f"/api/contacts/{contact}").json()
    assert detail["organization_name"] == "Linked Ltd"
    assert {d["id"] for d in detail["deals"]} == {deal, other_deal}
    timeline = [a["id"] for a in detail["timeline"]]
    assert timeline == [new, old]
    assert on_inactive_deal not in timeline
