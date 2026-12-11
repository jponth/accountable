"""Every dashboard figure, on a small hand-built dataset with today pinned to 2026-03-15."""

import pytest


@pytest.fixture
def data(client, make):
    org = make.org()
    contact = make.contact(organization_id=org)

    def won(value, close_date, organization=org):
        deal = make.deal(organization, stage="negotiation", value=value)
        make.move(deal, "won")
        client.patch(f"/api/deals/{deal}", json={"close_date": close_date})
        return deal

    won(10000, "2026-03-05")
    won(4000, "2026-02-10")
    won(6000, "2026-02-20")
    won(3000, "2025-10-01")
    won(99999, "2025-09-30")  # outside the 6-month window
    inactive_won = won(5000, "2026-03-02")
    client.post(f"/api/deals/{inactive_won}/deactivate")
    other_org = make.org()
    won(500, "2026-03-14", other_org)
    client.post(f"/api/organizations/{other_org}/deactivate")  # its won deal still counts

    make.deal(org, stage="new", value=1000, close_date="2026-04-01")
    make.deal(org, stage="qualified", value=2000, close_date="2026-03-10")  # late
    make.deal(org, stage="proposal", value=4000)
    make.deal(org, stage="negotiation", value=8000, close_date="2026-03-14")  # late
    inactive_open = make.deal(org, stage="proposal", value=50000, close_date="2026-01-01")
    client.post(f"/api/deals/{inactive_open}/deactivate")
    lost = make.deal(org, stage="proposal", value=7000)
    make.move(lost, "lost")

    follow = {
        "overdue_5": make.activity(contact_id=contact, follow_up_date="2026-03-10"),
        "overdue_1": make.activity(contact_id=contact, follow_up_date="2026-03-14"),
        "today": make.activity(contact_id=contact, follow_up_date="2026-03-15"),
        "in_2": make.activity(contact_id=contact, follow_up_date="2026-03-17"),
    }
    make.activity(contact_id=contact, follow_up_date="2026-03-01", follow_up_done=True)
    gone = make.activity(contact_id=contact, follow_up_date="2026-03-02")
    client.post(f"/api/activities/{gone}/deactivate")
    hidden_contact = make.contact()
    make.activity(contact_id=hidden_contact, follow_up_date="2026-03-03")
    client.post(f"/api/contacts/{hidden_contact}/deactivate")
    return {"follow": follow, "contact": contact, "org": org}


def get(client):
    return client.get("/api/dashboard").json()


def test_monthly_series(client, data):
    """DASH-08, DASH-09"""
    monthly = get(client)["monthly"]
    assert [(m["month"], m["revenue"], m["deals_won"]) for m in monthly] == [
        ("2025-10", 3000, 1),
        ("2025-11", 0, 0),
        ("2025-12", 0, 0),
        ("2026-01", 0, 0),
        ("2026-02", 10000, 2),
        ("2026-03", 10500, 2),
    ]
    assert [m["is_current"] for m in monthly] == [False] * 5 + [True]


def test_won_tiles(client, data):
    """DASH-03, DASH-06, RULE-11, RULE-15"""
    d = get(client)
    assert d["revenue_this_month"] == 10500
    assert d["revenue_last_month"] == 10000
    assert d["deals_won_this_month"] == 2
    assert d["deals_won_last_month"] == 2


def test_open_figures(client, data):
    """DASH-04, DASH-05, RULE-05, RULE-06, RULE-07"""
    d = get(client)
    assert d["open_pipeline_value"] == 15000
    assert d["open_deal_count"] == 4
    assert d["late_deal_count"] == 2
    assert d["expected_revenue"] == 8600
    assert [(s["stage"], s["count"], s["value"], s["expected_revenue"]) for s in d["stages"]] == [
        ("new", 1, 1000, 100),
        ("qualified", 1, 2000, 500),
        ("proposal", 1, 4000, 2000),
        ("negotiation", 1, 8000, 6000),
    ]


def test_funnel(client, data):
    """DASH-10"""
    funnel = get(client)["funnel"]
    reached = [s["reached_value"] for s in funnel]
    assert reached == [15000, 14000, 12000, 8000]
    assert reached == sorted(reached, reverse=True)
    assert funnel[0]["carried_share"] is None
    assert funnel[1]["carried_share"] == pytest.approx(14000 / 15000)
    assert funnel[3]["carried_share"] == pytest.approx(8000 / 12000)


def test_followups(client, data):
    """DASH-11, RULE-08"""
    f = get(client)["followups"]
    ids = data["follow"]
    assert [(a["id"], a["days"]) for a in f["overdue"]] == [
        (ids["overdue_5"], 5),
        (ids["overdue_1"], 1),
    ]
    assert [(a["id"], a["days"]) for a in f["upcoming"]] == [(ids["today"], 0), (ids["in_2"], 2)]
    assert all(a["is_overdue"] for a in f["overdue"])
    assert f["overdue"][0]["contact_name"]
    assert client.get("/api/followups").json() == f


def test_summary_matches(client, data):
    """DASH-01"""
    d = get(client)
    assert d["summary"] == {"overdue_followups": 2, "late_deals": 2}
    assert d["today"] == "2026-03-15"


def test_recent_activity(client, make):
    """DASH-12"""
    contact = make.contact()
    notes = [
        make.activity(contact_id=contact, occurred_at=f"2026-03-{day:02d}T09:00:00")
        for day in range(1, 13)
    ]
    gone = make.activity(contact_id=contact, occurred_at="2026-03-14T09:00:00")
    client.post(f"/api/activities/{gone}/deactivate")
    deal = make.deal(stage="new")
    make.move(deal, "qualified")  # stage change at 12:00 today
    recent = get(client)["recent_activity"]
    assert len(recent) == 10
    assert recent[0]["type"] == "stage_change"
    assert [a["id"] for a in recent[1:]] == list(reversed(notes))[:9]
    assert gone not in [a["id"] for a in recent]


def test_marking_won_shows_up(client, make):
    """RULE-03, DASH-03"""
    contact = make.contact(status="qualified")
    deal = make.deal(stage="negotiation", value=4200, contact_id=contact)
    before = get(client)["revenue_this_month"]
    client.post(f"/api/deals/{deal}/move", json={"stage": "won"})
    assert get(client)["revenue_this_month"] == before + 4200
    assert client.get(f"/api/contacts/{contact}").json()["status"] == "customer"


def test_on_first_of_month(client, make, pinned_today):
    """Dates: 'this month' on the 1st has one day."""
    from datetime import date

    from backend.app import clock

    clock.pin(date(2026, 3, 1))
    deal = make.deal(stage="negotiation", value=700)
    make.move(deal, "won")
    d = get(client)
    assert d["monthly"][-1] == {
        "month": "2026-03",
        "revenue": 700,
        "deals_won": 1,
        "is_current": True,
    }
    assert d["monthly"][0]["month"] == "2025-10"
