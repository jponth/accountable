import pytest


def _fields(response):
    return {tuple(e["loc"])[-1] for e in response.json()["detail"]}


def test_log_on_deal_links_main_contact(client, make):
    """REC-06"""
    contact = make.contact()
    deal = make.deal(contact_id=contact)
    r = client.post(
        "/api/activities",
        json={
            "type": "call",
            "deal_id": deal,
            "description": "Rang them",
            "follow_up_date": "2026-03-20",
        },
    )
    assert r.status_code == 201
    body = r.json()
    assert body["contact_id"] == contact
    assert body["follow_up_done"] is False
    assert body["occurred_at"].startswith("2026-03-15")


def test_deal_with_inactive_main_contact_keeps_its_timeline(client, make):
    """RULE-13, RULE-15: a note and a stage change on an active deal still show on its timeline
    when its main contact is inactive."""
    contact = make.contact()
    deal = make.deal(contact_id=contact)
    client.post(f"/api/contacts/{contact}/deactivate")
    r = client.post("/api/activities", json={"type": "note", "deal_id": deal, "description": "Hi"})
    assert r.status_code == 201
    assert r.json()["contact_id"] is None
    client.post(f"/api/deals/{deal}/move", json={"stage": "qualified"})
    timeline = client.get(f"/api/deals/{deal}").json()["timeline"]
    assert [a["description"] for a in timeline] == ["Moved from New to Qualified", "Hi"]


@pytest.mark.parametrize(
    "body, field",
    [
        ({"type": "note", "description": "x"}, "contact_id"),
        ({"type": "note", "contact_id": 1}, "description"),
        ({"type": "note", "contact_id": 1, "description": "  "}, "description"),
        ({"type": "stage_change", "contact_id": 1, "description": "x"}, "type"),
        ({"type": "meeting", "contact_id": 1, "description": "x"}, "type"),
        ({"type": "note", "contact_id": 999, "description": "x"}, "contact_id"),
        ({"type": "note", "deal_id": 999, "description": "x"}, "deal_id"),
    ],
)
def test_validation(client, make, body, field):
    """REC-06"""
    make.contact()
    r = client.post("/api/activities", json=body)
    assert r.status_code == 422
    assert field in _fields(r)


@pytest.mark.parametrize(
    "method, path",
    [
        ("patch", "/api/activities/999"),
        ("post", "/api/activities/999/deactivate"),
        ("post", "/api/activities/999/reactivate"),
    ],
)
def test_unknown_id_is_404(client, method, path):
    kwargs = {"json": {}} if method == "patch" else {}
    assert getattr(client, method)(path, **kwargs).status_code == 404


def test_edit_and_mark_done(client, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact, follow_up_date="2026-03-20")
    r = client.patch(
        f"/api/activities/{activity}", json={"description": "Updated", "follow_up_done": True}
    )
    assert r.status_code == 200
    assert r.json()["description"] == "Updated"
    assert r.json()["follow_up_done"] is True
    r = client.patch(f"/api/activities/{activity}", json={"follow_up_date": None})
    assert r.json()["follow_up_date"] is None
    assert (
        client.patch(f"/api/activities/{activity}", json={"description": None}).status_code == 422
    )


def test_stage_change_cannot_be_edited_but_can_be_deactivated(client, make):
    """REC-06"""
    deal = make.deal(stage="new")
    make.move(deal, "qualified")
    [entry] = client.get(f"/api/activities?deal_id={deal}").json()
    assert (
        client.patch(f"/api/activities/{entry['id']}", json={"description": "x"}).status_code == 409
    )
    assert client.post(f"/api/activities/{entry['id']}/deactivate").json()["is_active"] is False
    assert client.post(f"/api/activities/{entry['id']}/reactivate").json()["is_active"] is True


def test_list_newest_first_and_hides_inactive(client, make):
    """TL-01, RULE-13, RULE-15"""
    contact = make.contact()
    first = make.activity(contact_id=contact, occurred_at="2026-03-01T10:00:00")
    second = make.activity(contact_id=contact, occurred_at="2026-03-02T10:00:00")
    gone = make.activity(contact_id=contact, occurred_at="2026-03-03T10:00:00")
    client.post(f"/api/activities/{gone}/deactivate")
    ids = [a["id"] for a in client.get(f"/api/activities?contact_id={contact}").json()]
    assert ids == [second, first]
    ids = [
        a["id"]
        for a in client.get(f"/api/activities?contact_id={contact}&include_inactive=true").json()
    ]
    assert ids == [gone, second, first]
    client.post(f"/api/contacts/{contact}/deactivate")
    assert client.get(f"/api/activities?contact_id={contact}").json() == []


def test_timeline_marks_overdue_follow_ups(client, make):
    """RULE-08, TL-02: only a follow-up that isn't done and is due before today is overdue."""
    contact = make.contact()
    ids = {
        "overdue": make.activity(contact_id=contact, follow_up_date="2026-03-14"),
        "today": make.activity(contact_id=contact, follow_up_date="2026-03-15"),
        "done": make.activity(contact_id=contact, follow_up_date="2026-03-01", follow_up_done=True),
        "none": make.activity(contact_id=contact),
    }
    timeline = client.get(f"/api/contacts/{contact}").json()["timeline"]
    overdue = {a["id"]: a["follow_up_overdue"] for a in timeline}
    assert overdue == {
        ids["overdue"]: True,
        ids["today"]: False,
        ids["done"]: False,
        ids["none"]: False,
    }
