from datetime import date

import pytest
from sqlalchemy import select

from backend.app import rules
from backend.app.db import activities, contacts, deals, organizations
from backend.app.rules import deals as deal_rules

from .conftest import ALEX, PINNED_TODAY


def stage_changes(engine, deal_id):
    with engine.connect() as conn:
        return (
            conn.execute(
                select(activities)
                .where(activities.c.deal_id == deal_id, activities.c.type == "stage_change")
                .order_by(activities.c.id)
            )
            .mappings()
            .all()
        )


# ---------------------------------------------------------------- probability and order


def test_new_deal_takes_stage_probability_and_goes_on_top(make):
    """RULE-01, RULE-09"""
    org = make.org()
    first = make.deal(org, stage="proposal")
    second = make.deal(org, stage="proposal")
    assert make.row(deals, first)["probability"] == 50
    assert make.row(deals, second)["position"] < make.row(deals, first)["position"]


@pytest.mark.parametrize("stage", list(rules.STAGE_PROBABILITY))
def test_moving_sets_stage_probability(make, stage):
    """RULE-01"""
    start = "new" if stage != "new" else "qualified"
    deal = make.deal(stage=start)
    make.move(deal, stage)
    assert make.row(deals, deal)["probability"] == rules.STAGE_PROBABILITY[stage]


def test_hand_probability_survives_edit_until_stage_change(make, engine):
    """RULE-01"""
    deal = make.deal(stage="proposal")
    with engine.begin() as conn:
        rules.update_deal(conn, deal, {"probability": 63}, user_id=ALEX.id)
    with engine.begin() as conn:
        rules.update_deal(conn, deal, {"name": "Renamed"}, user_id=ALEX.id)
    assert make.row(deals, deal)["probability"] == 63
    make.move(deal, "negotiation")
    assert make.row(deals, deal)["probability"] == 75


def test_patch_stage_applies_move_rules(make, engine):
    """RULE-01, RULE-02, RULE-03"""
    contact = make.contact()
    deal = make.deal(stage="proposal", contact_id=contact, close_date=date(2026, 5, 1))
    with engine.begin() as conn:
        # Same probability as now: the person didn't type it, so it resets.
        rules.update_deal(conn, deal, {"stage": "negotiation", "probability": 50}, user_id=ALEX.id)
    row = make.row(deals, deal)
    assert row["probability"] == 75
    assert [a["description"] for a in stage_changes(engine, deal)] == [
        "Moved from Proposal to Negotiation"
    ]
    with engine.begin() as conn:
        # A different probability is the person's own, and is kept.
        rules.update_deal(conn, deal, {"stage": "proposal", "probability": 40}, user_id=ALEX.id)
    assert make.row(deals, deal)["probability"] == 40
    with engine.begin() as conn:
        rules.update_deal(
            conn, deal, {"stage": "won", "close_date": date(2026, 9, 9)}, user_id=ALEX.id
        )
    row = make.row(deals, deal)
    assert row["close_date"] == PINNED_TODAY
    assert row["probability"] == 100
    assert make.row(contacts, contact)["status"] == "customer"


def test_stage_change_writes_activity(make, engine):
    """RULE-02"""
    contact = make.contact()
    with_contact = make.deal(stage="proposal", contact_id=contact)
    without_contact = make.deal(stage="proposal")
    make.move(with_contact, "negotiation")
    make.move(without_contact, "negotiation")

    [entry] = stage_changes(engine, with_contact)
    assert entry["description"] == "Moved from Proposal to Negotiation"
    assert entry["contact_id"] == contact
    [entry] = stage_changes(engine, without_contact)
    assert entry["contact_id"] is None


def test_move_within_stage_changes_only_position(make, engine):
    """RULE-01, RULE-09"""
    org = make.org()
    a = make.deal(org, stage="qualified")
    b = make.deal(org, stage="qualified")  # b is on top of a
    with engine.begin() as conn:
        rules.update_deal(conn, a, {"probability": 33}, user_id=ALEX.id)
    make.move(b, "qualified", before_id=a, after_id=None)
    assert make.row(deals, b)["position"] > make.row(deals, a)["position"]
    assert make.row(deals, a)["probability"] == 33
    assert stage_changes(engine, b) == []


def test_won_and_lost(make):
    """RULE-03, RULE-04"""
    contact = make.contact(status="qualified")
    won = make.deal(stage="negotiation", contact_id=contact, close_date=date(2026, 6, 1))
    lost = make.deal(stage="negotiation", close_date=date(2026, 6, 1))
    make.move(won, "won")
    make.move(lost, "lost")
    assert make.row(deals, won)["close_date"] == PINNED_TODAY
    assert make.row(contacts, contact)["status"] == "customer"
    assert make.row(deals, lost)["close_date"] == PINNED_TODAY


def test_leaving_won_keeps_customer_and_close_date(make):
    """RULE-03"""
    contact = make.contact()
    deal = make.deal(stage="negotiation", contact_id=contact)
    make.move(deal, "won")
    make.move(deal, "negotiation")
    assert make.row(contacts, contact)["status"] == "customer"
    assert make.row(deals, deal)["close_date"] == PINNED_TODAY


# ---------------------------------------------------------------- positions


def test_position_between():
    """RULE-09"""
    assert rules.position_between(None, None) == 1.0
    assert rules.position_between(None, 5.0) == 4.0
    assert rules.position_between(5.0, None) == 6.0
    assert rules.position_between(1.0, 2.0) == 1.5


def _column(engine, stage):
    with engine.connect() as conn:
        return conn.execute(
            select(deals.c.id, deals.c.position)
            .where(deals.c.stage == stage)
            .order_by(deals.c.position)
        ).all()


def test_moves_to_top_bottom_middle_and_empty(make, engine):
    """RULE-09"""
    org = make.org()
    c = make.deal(org, stage="new")
    b = make.deal(org, stage="new")
    a = make.deal(org, stage="new")  # order: a, b, c
    mover = make.deal(org, stage="qualified")
    make.move(mover, "new", before_id=a, after_id=b)
    assert [r.id for r in _column(engine, "new")] == [a, mover, b, c]
    make.move(mover, "new", before_id=c, after_id=None)
    assert [r.id for r in _column(engine, "new")] == [a, b, c, mover]
    make.move(mover, "new", before_id=None, after_id=a)
    assert [r.id for r in _column(engine, "new")] == [mover, a, b, c]
    make.move(mover, "proposal")
    assert _column(engine, "proposal") == [(mover, 1.0)]


def test_renumbers_when_gap_is_tiny(make, engine):
    """RULE-09"""
    org = make.org()
    upper = make.deal(org, stage="new")
    lower = make.deal(org, stage="new")
    with engine.begin() as conn:
        conn.execute(deals.update().where(deals.c.id == lower).values(position=1.0))
        conn.execute(deals.update().where(deals.c.id == upper).values(position=1.0 + 1e-7))
    mover = make.deal(org, stage="qualified")
    make.move(mover, "new", before_id=lower, after_id=upper)
    column = _column(engine, "new")
    assert [r.id for r in column] == [lower, mover, upper]
    assert column[0].position == 1.0 and column[2].position == 2.0


# ---------------------------------------------------------------- deactivating


@pytest.fixture
def org_with_records(make, engine):
    org = make.org()
    active_contact = make.contact(organization_id=org)
    lone_inactive = make.contact(organization_id=org)
    with engine.begin() as conn:
        rules.deactivate(conn, contacts, lone_inactive, user_id=ALEX.id)
    open_deal = make.deal(org, stage="proposal", contact_id=active_contact)
    won = make.deal(org, stage="negotiation")
    make.move(won, "won")
    lost = make.deal(org, stage="new")
    make.move(lost, "lost")
    return {
        "org": org,
        "active_contact": active_contact,
        "lone_inactive": lone_inactive,
        "open_deal": open_deal,
        "won": won,
        "lost": lost,
    }


def test_deactivate_preview_counts_active_contacts_and_open_deals(make, engine, org_with_records):
    """RULE-10"""
    with engine.connect() as conn:
        assert rules.deactivate_preview(conn, org_with_records["org"]) == {
            "contacts": 1,
            "deals": 1,
        }


def test_deactivating_organization_cascades(make, engine, org_with_records):
    """RULE-11"""
    r = org_with_records
    with engine.begin() as conn:
        rules.deactivate_organization(conn, r["org"], user_id=ALEX.id)
    assert make.row(organizations, r["org"])["is_active"] is False
    for table, key in ((contacts, "active_contact"), (deals, "open_deal")):
        row = make.row(table, r[key])
        assert row["is_active"] is False
        assert row["deactivated_with_org_id"] == r["org"]
    for key in ("won", "lost"):
        row = make.row(deals, r[key])
        assert row["is_active"] is True
        assert row["deactivated_with_org_id"] is None
    assert make.row(contacts, r["lone_inactive"])["deactivated_with_org_id"] is None


def test_reactivating_organization_brings_back_exactly_the_cascade(make, engine, org_with_records):
    """RULE-14"""
    r = org_with_records
    with engine.begin() as conn:
        rules.deactivate_organization(conn, r["org"], user_id=ALEX.id)
    with engine.begin() as conn:
        rules.reactivate_organization(conn, r["org"], user_id=ALEX.id)
    assert make.row(organizations, r["org"])["is_active"] is True
    for table, key in ((contacts, "active_contact"), (deals, "open_deal")):
        row = make.row(table, r[key])
        assert row["is_active"] is True
        assert row["deactivated_with_org_id"] is None
    assert make.row(contacts, r["lone_inactive"])["is_active"] is False


@pytest.mark.parametrize("table", [contacts, deals, activities])
def test_deactivate_and_reactivate_touch_only_that_record(make, engine, table):
    """RULE-12, RULE-14"""
    org = make.org()
    contact = make.contact(organization_id=org, email="a@b.com")
    deal = make.deal(org, contact_id=contact)
    activity = make.activity(deal_id=deal)
    target = {"contacts": contact, "deals": deal, "activities": activity}[table.name]
    before = {
        t.name: dict(make.row(t, i))
        for t, i in ((contacts, contact), (deals, deal), (activities, activity))
    }
    with engine.begin() as conn:
        rules.deactivate(conn, table, target, user_id=ALEX.id)
    for t, i in ((contacts, contact), (deals, deal), (activities, activity)):
        assert make.row(t, i)["is_active"] is (t is not table)
    with engine.begin() as conn:
        rules.reactivate(conn, table, target, user_id=ALEX.id)
    for t, i in ((contacts, contact), (deals, deal), (activities, activity)):
        after = dict(make.row(t, i))
        expected = {k: v for k, v in before[t.name].items() if k != "updated_at"}
        assert {k: v for k, v in after.items() if k != "updated_at"} == expected


def test_activity_on_deal_links_main_contact(make):
    """REC-06"""
    contact = make.contact()
    deal = make.deal(contact_id=contact)
    activity = make.activity(deal_id=deal)
    assert make.row(activities, activity)["contact_id"] == contact


def test_activity_on_deal_skips_inactive_main_contact(make, engine):
    """REC-06, RULE-15: an inactive main contact isn't linked, so the activity still shows."""
    contact = make.contact()
    deal = make.deal(contact_id=contact)
    with engine.begin() as conn:
        rules.deactivate(conn, contacts, contact, user_id=ALEX.id)
    activity = make.activity(deal_id=deal)
    assert make.row(activities, activity)["contact_id"] is None


def test_stage_change_skips_inactive_main_contact(make, engine):
    """RULE-02, RULE-15"""
    contact = make.contact()
    deal = make.deal(contact_id=contact, stage="new")
    with engine.begin() as conn:
        rules.deactivate(conn, contacts, contact, user_id=ALEX.id)
    make.move(deal, "qualified")
    [entry] = stage_changes(engine, deal)
    assert entry["contact_id"] is None


def test_activity_needs_contact_or_deal(engine):
    """REC-06"""
    with pytest.raises(rules.FieldError) as error, engine.begin() as conn:
        rules.log_activity(conn, {"type": "note", "description": "x"}, user_id=ALEX.id)
    assert error.value.field == "contact_id"


def test_stage_change_activity_cannot_be_edited(make, engine):
    """REC-06"""
    deal = make.deal(stage="new")
    make.move(deal, "qualified")
    [entry] = stage_changes(engine, deal)
    with pytest.raises(rules.Conflict), engine.begin() as conn:
        rules.update_activity(conn, entry["id"], {"description": "x"}, user_id=ALEX.id)


# ---------------------------------------------------------------- transactions


def test_failed_move_rolls_back(make, engine, monkeypatch):
    """RULE-09"""
    contact = make.contact()
    deal = make.deal(stage="negotiation", contact_id=contact)
    before = dict(make.row(deals, deal))

    def boom(*args, **kwargs):
        raise RuntimeError("disk full")

    monkeypatch.setattr(deal_rules, "insert", boom)
    with pytest.raises(RuntimeError), engine.begin() as conn:
        rules.move_deal(conn, deal, "won", None, None, user_id=ALEX.id)
    assert dict(make.row(deals, deal)) == before
    assert make.row(contacts, contact)["status"] == "lead"


def test_failed_cascade_rolls_back(make, engine, org_with_records):
    """RULE-11"""
    r = org_with_records
    with pytest.raises(RuntimeError), engine.begin() as conn:
        rules.deactivate_organization(conn, r["org"], user_id=ALEX.id)
        raise RuntimeError("crash partway")
    assert make.row(organizations, r["org"])["is_active"] is True
    assert make.row(contacts, r["active_contact"])["is_active"] is True
    assert make.row(deals, r["open_deal"])["is_active"] is True
