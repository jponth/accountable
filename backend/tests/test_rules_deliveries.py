"""Deliveries: status, which deals are listed, update order, the checks and who."""

from datetime import date, timedelta

import pytest
from sqlalchemy import func, select

from backend.app import queries, rules
from backend.app.db import activities, deals, deliveries, delivery_stages, delivery_updates

from .conftest import ALEX, PINNED_TODAY, SAM, Factory


def rows(engine, include_inactive=False) -> dict[int, dict]:
    with engine.connect() as conn:
        found = conn.execute(queries.delivery_rows(include_inactive)).mappings()
        return {r["id"]: dict(r) for r in found}


def status(engine, deal_id) -> str:
    return rows(engine, include_inactive=True)[deal_id]["status"]


@pytest.fixture
def won(make):
    return make.deal(stage="won")


def _edit(engine, update_id, user=ALEX, **data):
    with engine.begin() as conn:
        rules.update_update(conn, update_id, data, user.id)


def _set_active(engine, update_id, active):
    with engine.begin() as conn:
        rules.set_update_active(conn, update_id, active, ALEX.id)


# ---------------------------------------------------------------- status


def test_status_follows_the_project_manager_and_updates(make, engine, won):
    """RULE-18, decision 21, decision 22"""
    assert status(engine, won) == "not_started"
    make.delivery(won)
    assert status(engine, won) == "started"
    make.delivery_update(won, 40, "2026-03-01")
    assert status(engine, won) == "work_in_progress"
    last = make.delivery_update(won, 100, "2026-03-10")
    assert status(engine, won) == "completed"
    _edit(engine, last, percent_complete=90)
    assert status(engine, won) == "work_in_progress"
    for update_id in _update_ids(engine, won):
        _set_active(engine, update_id, False)
    assert status(engine, won) == "started"


def _update_ids(engine, deal_id) -> list[int]:
    with engine.connect() as conn:
        query = (
            select(delivery_updates.c.id)
            .join(deliveries, deliveries.c.id == delivery_updates.c.delivery_id)
            .where(deliveries.c.deal_id == deal_id)
        )
        return list(conn.execute(query).scalars())


def test_winning_a_deal_makes_no_record(make, engine, won):
    """Decision 21: a Won deal is listed as Not started with nothing in the database."""
    with engine.connect() as conn:
        assert conn.execute(select(func.count()).select_from(deliveries)).scalar() == 0
    assert rows(engine)[won]["project_manager"] is None


# ---------------------------------------------------------------- which deals


def test_which_deals_are_listed(make, engine, won):
    """RULE-17, RULE-23"""
    open_deal = make.deal(stage="proposal")
    lost = make.deal(stage="lost")
    left_won = make.deal(stage="won")
    make.delivery(left_won)
    make.move(left_won, "negotiation")
    listed = rows(engine)
    assert won in listed
    assert open_deal not in listed
    assert lost not in listed
    assert listed[left_won]["deal_stage"] == "negotiation"
    assert listed[left_won]["status"] == "started"


def test_a_won_deal_that_leaves_won_without_a_delivery_drops_out(make, engine, won):
    """Decision 21"""
    make.move(won, "negotiation")
    assert won not in rows(engine, include_inactive=True)


def test_an_inactive_deal_is_listed_only_with_include_inactive(make, engine, won):
    """RULE-17, decision 23: reactivating the deal brings the delivery back as it was."""
    make.delivery(won)
    make.delivery_update(won, 30)
    with engine.begin() as conn:
        rules.deactivate(conn, deals, won, ALEX.id)
    assert won not in rows(engine)
    assert rows(engine, include_inactive=True)[won]["is_active"] is False
    with engine.begin() as conn:
        rules.reactivate(conn, deals, won, ALEX.id)
    assert rows(engine)[won]["latest_percent"] == 30


# ---------------------------------------------------------------- order


def test_updates_on_the_same_date_order_by_when_added(make, engine, won):
    """RULE-19"""
    make.delivery(won)
    make.delivery_update(won, 20, "2026-03-05", stage="Design")
    make.delivery_update(won, 20, "2026-03-05", stage="Build")
    make.delivery_update(won, 10, "2026-03-01", stage="Planning")
    assert rows(engine)[won]["latest_stage"] == "Build"


def test_adding_below_the_update_before_is_refused(make, engine, won):
    """RULE-20"""
    make.delivery(won)
    make.delivery_update(won, 40, "2026-03-01")
    with pytest.raises(rules.FieldError) as error:
        make.delivery_update(won, 30, "2026-03-02")
    assert error.value.field == "percent_complete"
    assert error.value.message == "Must be at least 40%, the update before it."


def test_adding_above_the_update_after_is_refused(make, engine, won):
    """RULE-20: an update dated before an existing one must fit under it."""
    make.delivery(won)
    make.delivery_update(won, 70, "2026-03-10")
    with pytest.raises(rules.FieldError) as error:
        make.delivery_update(won, 80, "2026-03-01")
    assert error.value.message == "Can't be more than 70%, the update after it."
    make.delivery_update(won, 70, "2026-03-01")  # equal is fine


def test_editing_keeps_the_order(make, engine, won):
    """RULE-20: between the update before it and the update after it."""
    make.delivery(won)
    make.delivery_update(won, 20, "2026-03-01")
    middle = make.delivery_update(won, 50, "2026-03-05")
    make.delivery_update(won, 70, "2026-03-10")
    with pytest.raises(rules.FieldError, match="Must be at least 20%"):
        _edit(engine, middle, percent_complete=10)
    with pytest.raises(rules.FieldError, match="Can't be more than 70%"):
        _edit(engine, middle, percent_complete=80)
    with pytest.raises(rules.FieldError, match="Must be at least 70%"):
        _edit(engine, middle, reported_on=date(2026, 3, 12))
    _edit(engine, middle, percent_complete=60)


def test_an_inactive_update_is_left_out_of_the_check(make, engine, won):
    """RULE-20, RULE-24"""
    make.delivery(won)
    high = make.delivery_update(won, 80, "2026-03-01")
    _set_active(engine, high, False)
    make.delivery_update(won, 30, "2026-03-05")
    _edit(engine, high, percent_complete=90)  # inactive: not in the order, no check
    with pytest.raises(rules.FieldError) as error:
        _set_active(engine, high, True)
    assert error.value.message == (
        "Can't reactivate: 90% is more than the update after it (30%). "
        "Edit the updates around it first."
    )


def test_reactivating_below_the_update_before_is_refused(make, engine, won):
    """RULE-24"""
    make.delivery(won)
    make.delivery_update(won, 10, "2026-03-01")
    low = make.delivery_update(won, 20, "2026-03-05")
    _set_active(engine, low, False)
    make.delivery_update(won, 50, "2026-03-03")
    with pytest.raises(rules.FieldError, match="20% is less than the update before it \\(50%\\)"):
        _set_active(engine, low, True)


# ---------------------------------------------------------------- the other checks


def test_a_date_after_today_is_refused(make, engine, won):
    """RULE-21"""
    make.delivery(won)
    tomorrow = (PINNED_TODAY + timedelta(days=1)).isoformat()
    with pytest.raises(rules.FieldError) as error:
        make.delivery_update(won, 10, tomorrow)
    assert (error.value.field, error.value.message) == ("reported_on", "Can't be in the future.")
    update_id = make.delivery_update(won, 10, PINNED_TODAY.isoformat())
    with pytest.raises(rules.FieldError, match="future"):
        _edit(engine, update_id, reported_on=PINNED_TODAY + timedelta(days=1))


def test_an_update_needs_a_project_manager(make, won):
    """RULE-22"""
    with pytest.raises(rules.FieldError, match="Assign a project manager"):
        make.delivery_update(won, 10)


def test_a_blank_project_manager_is_refused(make, won):
    """DLV-09"""
    with pytest.raises(rules.FieldError):
        make.delivery(won, "   ")


def test_changing_the_project_manager_keeps_one_delivery(engine, won):
    """RULE-25: the first sets created_by and updated_by, a change sets updated_by only."""
    Factory(engine, ALEX).delivery(won, "Raj Okafor")
    Factory(engine, SAM).delivery(won, " Mei Chen ")
    with engine.connect() as conn:
        found = conn.execute(select(deliveries).where(deliveries.c.deal_id == won)).mappings().all()
    assert len(found) == 1
    assert found[0]["project_manager"] == "Mei Chen"
    assert (found[0]["created_by"], found[0]["updated_by"]) == (ALEX.id, SAM.id)


def test_only_a_won_deal_starts_a_delivery(make):
    """RULE-17, decision 21"""
    with pytest.raises(rules.Conflict):
        make.delivery(make.deal(stage="negotiation"))


def test_stage_names_match_ignoring_case_and_spaces(make, engine, won):
    """Decision 24"""
    make.delivery(won)
    with engine.begin() as conn:
        build = rules.stage_for(conn, "Build", ALEX.id)
        assert rules.stage_for(conn, "build ", ALEX.id) == build
        assert rules.stage_for(conn, "BUILD", ALEX.id) == build
        migration = rules.stage_for(conn, " Data migration ", ALEX.id)
        assert rules.stage_for(conn, "data MIGRATION", ALEX.id) == migration
    with engine.connect() as conn:
        names = list(conn.execute(queries.delivery_stage_names()).mappings())
    assert [n["name"] for n in names] == [
        "Planning",
        "Design",
        "Build",
        "Test",
        "Handover",
        "Data migration",
    ]


def test_a_new_stage_name_is_listed_for_the_next_update(make, engine, won):
    """Decision 24: added once, by whoever typed it."""
    make.delivery(won)
    make.delivery_update(won, 10, stage="Data migration")
    other = make.deal(stage="won")
    make.delivery(other)
    make.delivery_update(other, 10, stage="data migration")
    with engine.connect() as conn:
        found = (
            conn.execute(
                select(delivery_stages).where(delivery_stages.c.name_key == "data migration")
            )
            .mappings()
            .all()
        )
    assert len(found) == 1
    assert (found[0]["name"], found[0]["created_by"]) == ("Data migration", ALEX.id)


def test_an_inactive_deals_delivery_cant_be_changed(make, engine, won):
    """Decision 23"""
    make.delivery(won)
    update_id = make.delivery_update(won, 10)
    with engine.begin() as conn:
        rules.deactivate(conn, deals, won, ALEX.id)
    for change in (
        lambda: make.delivery(won, "Someone else"),
        lambda: make.delivery_update(won, 20, "2026-03-02"),
        lambda: _edit(engine, update_id, percent_complete=15),
        lambda: _set_active(engine, update_id, False),
    ):
        with pytest.raises(rules.Conflict):
            change()


def test_no_activity_is_written(make, engine, won):
    """RULE-26"""
    with engine.connect() as conn:
        before = conn.execute(select(func.count()).select_from(activities)).scalar()
    make.delivery(won)
    make.delivery(won, "Mei Chen")
    update_id = make.delivery_update(won, 10)
    _edit(engine, update_id, percent_complete=20, stage="Data migration")
    _set_active(engine, update_id, False)
    _set_active(engine, update_id, True)
    with engine.connect() as conn:
        assert conn.execute(select(func.count()).select_from(activities)).scalar() == before


def test_a_stage_name_added_by_someone_else_at_the_same_moment_is_used(engine, monkeypatch):
    """Decision 24, plan risk 4: the unique clash is caught, and their stage is used."""
    from backend.app.rules import deliveries as delivery_rules

    real_find = delivery_rules._find_stage
    calls = []

    def not_there_yet(conn, key):
        calls.append(key)
        return None if len(calls) == 1 else real_find(conn, key)

    monkeypatch.setattr(delivery_rules, "_find_stage", not_there_yet)
    with engine.begin() as conn:
        build = real_find(conn, "build")
        assert rules.stage_for(conn, "BUILD", SAM.id) == build
    assert calls == ["build", "build"]
