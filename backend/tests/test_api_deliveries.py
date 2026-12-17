"""The delivery routes: shapes, field errors, 404 and 409."""

import pytest

from .conftest import ALEX

ROW_FIELDS = {
    "id",
    "name",
    "is_active",
    "deal_stage",
    "delivery_id",
    "project_manager",
    "status",
    "latest_stage",
    "latest_percent",
    "latest_reported_on",
}


@pytest.fixture
def won(make):
    contact = make.contact(name="Ava Patel")
    return make.deal(stage="won", contact_id=contact, name="Acme rollout", value=12500)


def _update(client, deal_id, percent, reported_on="2026-03-01", stage="Build"):
    body = {"stage": stage, "percent_complete": percent, "reported_on": reported_on}
    return client.post(f"/api/deliveries/{deal_id}/updates", json=body)


def _field_error(response) -> tuple[str, str]:
    assert response.status_code == 422, response.text
    detail = response.json()["detail"][0]
    return detail["loc"][-1], detail["msg"]


def test_the_list(client, make, won):
    """DLV-01, RULE-17: one row per Won deal, with the latest update's fields."""
    make.deal(stage="proposal")
    started = make.deal(stage="won", name="Beta build")
    make.delivery(started, "Raj Okafor")
    make.delivery_update(started, 75, "2026-03-03", stage="Build")
    listed = client.get("/api/deliveries").json()
    assert [r["id"] for r in listed] == [won, started]  # Not started first (DLV-02)
    assert set(listed[0]) == ROW_FIELDS
    assert listed[0]["status"] == "not_started"
    assert listed[1] | {"id": 0, "delivery_id": 0} == {
        "id": 0,
        "name": "Beta build",
        "is_active": True,
        "deal_stage": "won",
        "delivery_id": 0,
        "project_manager": "Raj Okafor",
        "status": "work_in_progress",
        "latest_stage": "Build",
        "latest_percent": 75,
        "latest_reported_on": "2026-03-03",
    }


def test_a_deal_moved_out_of_won_keeps_its_row(client, make, won):
    """DLV-03, RULE-23"""
    make.delivery(won)
    make.move(won, "negotiation")
    row = client.get("/api/deliveries").json()[0]
    assert (row["id"], row["deal_stage"], row["status"]) == (won, "negotiation", "started")


def test_the_detail(client, make, won):
    """DLV-08, AUTH-10, AUTH-11: links, who, and every update latest first."""
    before = client.get(f"/api/deliveries/{won}").json()
    assert before["status"] == "not_started"
    assert before["updates"] == []
    assert before["created_by_name"] is None
    make.delivery(won)
    first = make.delivery_update(won, 20, "2026-03-01", stage="Planning")
    second = make.delivery_update(won, 50, "2026-03-05", stage="Build")
    client.post(f"/api/delivery-updates/{first}/deactivate")
    detail = client.get(f"/api/deliveries/{won}").json()
    assert detail["contact_name"] == "Ava Patel"
    assert detail["organization_name"].startswith("Org")
    assert detail["value"] == 12500
    assert detail["created_by_name"] == detail["updated_by_name"] == ALEX.name
    assert [u["id"] for u in detail["updates"]] == [second, first]
    assert [u["is_active"] for u in detail["updates"]] == [True, False]
    assert detail["updates"][0]["stage"] == "Build"
    assert detail["updates"][0]["created_by_name"] == ALEX.name


def test_a_deal_outside_the_list_is_404(client, make):
    """RULE-17"""
    assert client.get(f"/api/deliveries/{make.deal(stage='proposal')}").status_code == 404
    assert client.get("/api/deliveries/9999").status_code == 404


def test_assigning_and_changing_the_project_manager(client, won):
    """DLV-09"""
    assigned = client.put(f"/api/deliveries/{won}/project-manager", json={"project_manager": "Raj"})
    assert assigned.status_code == 200
    assert (assigned.json()["project_manager"], assigned.json()["status"]) == ("Raj", "started")
    changed = client.put(f"/api/deliveries/{won}/project-manager", json={"project_manager": "Mei"})
    assert changed.json()["project_manager"] == "Mei"
    blank = client.put(f"/api/deliveries/{won}/project-manager", json={"project_manager": "  "})
    assert _field_error(blank)[0] == "project_manager"


def test_a_project_manager_on_a_deal_that_isnt_won_is_409(client, make):
    """RULE-17"""
    deal = make.deal(stage="proposal")
    response = client.put(f"/api/deliveries/{deal}/project-manager", json={"project_manager": "R"})
    assert response.status_code == 409


def test_adding_and_editing_an_update(client, make, won):
    """DLV-10"""
    make.delivery(won)
    added = _update(client, won, 40, stage="data migration ")
    assert added.status_code == 201
    assert added.json()["stage"] == "data migration"
    edited = client.patch(
        f"/api/delivery-updates/{added.json()['id']}",
        json={"percent_complete": 45, "stage": "Test"},
    )
    assert (edited.json()["percent_complete"], edited.json()["stage"]) == (45, "Test")
    names = [s["name"] for s in client.get("/api/delivery-stages").json()]
    assert names[:5] == ["Planning", "Design", "Build", "Test", "Handover"]
    assert "data migration" in names


def test_field_errors_carry_the_specs_messages(client, make, won):
    """RULE-20, RULE-21, RULE-22"""
    assert _field_error(_update(client, won, 10))[1] == "Assign a project manager to add updates."
    make.delivery(won)
    _update(client, won, 40)
    assert _field_error(_update(client, won, 30, "2026-03-02")) == (
        "percent_complete",
        "Must be at least 40%, the update before it.",
    )
    assert _field_error(_update(client, won, 50, "2026-03-16")) == (
        "reported_on",
        "Can't be in the future.",
    )
    assert _field_error(_update(client, won, 101))[0] == "percent_complete"
    assert _field_error(_update(client, won, 50, stage=" "))[0] == "stage"
    added = _update(client, won, 50, "2026-03-03").json()
    missing = client.patch(f"/api/delivery-updates/{added['id']}", json={"stage": None})
    assert _field_error(missing)[0] == "stage"


def test_reactivating_out_of_order_is_a_422(client, make, won):
    """RULE-24"""
    make.delivery(won)
    high = make.delivery_update(won, 80, "2026-03-01")
    client.post(f"/api/delivery-updates/{high}/deactivate")
    make.delivery_update(won, 30, "2026-03-05")
    response = client.post(f"/api/delivery-updates/{high}/reactivate")
    assert _field_error(response)[1].startswith("Can't reactivate: 80% is more than")


def test_deactivating_and_reactivating_an_update(client, make, won):
    """DLV-08: a deactivated update leaves the status; reactivated, it counts again."""
    make.delivery(won)
    update_id = make.delivery_update(won, 30)
    off = client.post(f"/api/delivery-updates/{update_id}/deactivate").json()
    assert off["is_active"] is False
    assert client.get(f"/api/deliveries/{won}").json()["status"] == "started"
    on = client.post(f"/api/delivery-updates/{update_id}/reactivate").json()
    assert on["is_active"] is True
    assert client.get(f"/api/deliveries/{won}").json()["status"] == "work_in_progress"


def test_an_inactive_deal_is_409(client, make, won):
    """Decision 23"""
    make.delivery(won)
    update_id = make.delivery_update(won, 10)
    client.post(f"/api/deals/{won}/deactivate")
    assert client.get(f"/api/deliveries/{won}").json()["is_active"] is False
    assert won not in [r["id"] for r in client.get("/api/deliveries").json()]
    assert won in [r["id"] for r in client.get("/api/deliveries?include_inactive=true").json()]
    put = client.put(f"/api/deliveries/{won}/project-manager", json={"project_manager": "Mei"})
    assert put.status_code == 409
    assert _update(client, won, 20, "2026-03-02").status_code == 409
    assert client.post(f"/api/delivery-updates/{update_id}/deactivate").status_code == 409


def test_an_unknown_update_is_404(client):
    assert (
        client.patch("/api/delivery-updates/999", json={"percent_complete": 5}).status_code == 404
    )


def test_a_deal_says_whether_it_has_a_delivery(client, make, won):
    """DEAL-04: the deal page shows the Delivery panel for a Won deal or one with a delivery."""
    assert client.get(f"/api/deals/{won}").json()["has_delivery"] is False
    make.delivery(won)
    make.move(won, "proposal")
    assert client.get(f"/api/deals/{won}").json()["has_delivery"] is True
