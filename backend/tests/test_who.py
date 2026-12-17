"""RULE-16, REC-01, AUTH-10, AUTH-11: who added each record and who last changed it."""

import pytest

from backend.app.db import activities, contacts, deals, organizations

from .conftest import ALEX, SAM


@pytest.fixture
def sam(client_as):
    return client_as(SAM)


def _who(make, table, record_id):
    row = make.row(table, record_id)
    return row["created_by"], row["updated_by"]


def test_adding_credits_the_person_and_editing_credits_the_editor(client, sam, make):
    """RULE-16, AUTH-10"""
    org = client.post("/api/organizations", json={"name": "Acme"}).json()
    assert _who(make, organizations, org["id"]) == (ALEX.id, ALEX.id)
    assert (org["created_by_name"], org["updated_by_name"]) == ("Alex Morgan", "Alex Morgan")

    edited = sam.patch(f"/api/organizations/{org['id']}", json={"industry": "Retail"}).json()
    assert _who(make, organizations, org["id"]) == (ALEX.id, SAM.id)
    assert (edited["created_by_name"], edited["updated_by_name"]) == ("Alex Morgan", "Sam Patel")


@pytest.mark.parametrize(
    ("path", "body", "table"),
    [
        ("/api/contacts", {"name": "Jo"}, contacts),
        ("/api/deals", {"name": "Big deal", "value": 100}, deals),
        ("/api/activities", {"type": "note", "description": "Hi"}, activities),
    ],
)
def test_every_kind_of_record_records_who(client, sam, make, path, body, table):
    """REC-01, RULE-16"""
    org = make.org()
    contact = make.contact()
    links = {
        "/api/deals": {"organization_id": org},
        "/api/activities": {"contact_id": contact},
    }.get(path, {})
    record = client.post(path, json={**body, **links}).json()
    assert _who(make, table, record["id"]) == (ALEX.id, ALEX.id)
    sam.post(f"{path}/{record['id']}/deactivate")
    assert _who(make, table, record["id"]) == (ALEX.id, SAM.id)


def test_a_move_is_credited_to_the_mover(sam, make, engine):
    """RULE-16 with RULE-02 and RULE-03: the stage-change entry and the new customer."""
    contact = make.contact()
    deal = make.deal(stage="negotiation", contact_id=contact)
    sam.post(f"/api/deals/{deal}/move", json={"stage": "won"})
    assert _who(make, deals, deal) == (ALEX.id, SAM.id)
    assert _who(make, contacts, contact) == (ALEX.id, SAM.id)
    timeline = sam.get(f"/api/deals/{deal}").json()["timeline"]
    [entry] = [a for a in timeline if a["type"] == "stage_change"]
    assert _who(make, activities, entry["id"]) == (SAM.id, SAM.id)
    assert entry["created_by_name"] == "Sam Patel"


def test_a_stage_change_through_edit_is_credited_to_the_editor(sam, make):
    """RULE-16 with RULE-02"""
    deal = make.deal(stage="new")
    sam.patch(f"/api/deals/{deal}", json={"stage": "qualified"})
    timeline = sam.get(f"/api/deals/{deal}").json()["timeline"]
    assert [a["created_by_name"] for a in timeline] == ["Sam Patel"]


def test_the_cascade_is_credited_to_whoever_did_it(sam, client, make):
    """RULE-16 with RULE-11 and RULE-14"""
    org = make.org()
    contact = make.contact(organization_id=org)
    deal = make.deal(org, stage="proposal")
    sam.post(f"/api/organizations/{org}/deactivate")
    for table, record in ((organizations, org), (contacts, contact), (deals, deal)):
        assert _who(make, table, record) == (ALEX.id, SAM.id)
    client.post(f"/api/organizations/{org}/reactivate")
    for table, record in ((organizations, org), (contacts, contact), (deals, deal)):
        assert _who(make, table, record) == (ALEX.id, ALEX.id)


def test_reads_return_the_names(client, sam, make):
    """AUTH-10, AUTH-11: detail pages, timelines, lists and recent activity."""
    org = make.org()
    contact = make.contact(organization_id=org)
    deal = make.deal(org, contact_id=contact)
    sam.post("/api/activities", json={"type": "call", "description": "Rang", "deal_id": deal})

    for path in (f"/api/organizations/{org}", f"/api/contacts/{contact}", f"/api/deals/{deal}"):
        record = client.get(path).json()
        assert record["created_by_name"] == "Alex Morgan", path
        assert record["updated_by_name"] == "Alex Morgan", path

    for path in (f"/api/deals/{deal}", f"/api/contacts/{contact}"):
        [entry] = client.get(path).json()["timeline"]
        assert entry["created_by_name"] == "Sam Patel", path

    [recent] = client.get("/api/dashboard").json()["recent_activity"]
    assert recent["created_by_name"] == "Sam Patel"
    [listed] = client.get("/api/organizations").json()
    assert listed["created_by_name"] == "Alex Morgan"


def test_deliveries_record_who(client, sam, make):
    """RULE-25, AUTH-10, AUTH-11: Alex assigns, Sam changes; Sam adds an update and Alex
    edits it; adding an update leaves the delivery's updated_by alone."""
    from backend.app.db import deliveries, delivery_updates

    deal = make.deal(stage="won")
    client.put(f"/api/deliveries/{deal}/project-manager", json={"project_manager": "Raj"})
    detail = sam.put(f"/api/deliveries/{deal}/project-manager", json={"project_manager": "Mei"})
    delivery_id = detail.json()["delivery_id"]
    assert _who(make, deliveries, delivery_id) == (ALEX.id, SAM.id)
    assert (detail.json()["created_by_name"], detail.json()["updated_by_name"]) == (
        "Alex Morgan",
        "Sam Patel",
    )

    body = {"stage": "Build", "percent_complete": 30, "reported_on": "2026-03-01"}
    added = sam.post(f"/api/deliveries/{deal}/updates", json=body).json()
    client.put(f"/api/deliveries/{deal}/project-manager", json={"project_manager": "Raj"})
    sam.post(f"/api/deliveries/{deal}/updates", json={**body, "percent_complete": 40})
    assert _who(make, deliveries, delivery_id) == (ALEX.id, ALEX.id)

    client.patch(f"/api/delivery-updates/{added['id']}", json={"percent_complete": 35})
    assert _who(make, delivery_updates, added["id"]) == (SAM.id, ALEX.id)
    shown = client.get(f"/api/deliveries/{deal}").json()["updates"][-1]
    assert (shown["created_by_name"], shown["updated_by_name"]) == ("Sam Patel", "Alex Morgan")
