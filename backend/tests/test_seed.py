from collections import Counter
from datetime import date

import pytest
from sqlalchemy import select

from backend.app import clock, db, rules, seed
from backend.app.db import SAMPLE_USER_ID, activities, contacts, deals, organizations, users

from .conftest import ALEX


def _rows(engine, table):
    with engine.connect() as conn:
        return [dict(r) for r in conn.execute(select(table).order_by(table.c.id)).mappings()]


@pytest.fixture
def seeded(engine):
    seed.seed(engine)
    return {t.name: _rows(engine, t) for t in (organizations, contacts, deals, activities)}


def _open(d):
    return d["is_active"] and d["stage"] in db.OPEN_STAGES


def test_counts_and_spread(seeded):
    """SEED-03, SEED-04, SEED-05, SEED-11"""
    assert 13 <= len(seeded["organizations"]) <= 17
    assert len({o["industry"] for o in seeded["organizations"]}) >= 6
    assert all(o["website"].startswith("https://") for o in seeded["organizations"])
    assert 45 <= len(seeded["contacts"]) <= 55
    statuses = Counter(c["status"] for c in seeded["contacts"] if c["is_active"])
    assert set(statuses) == {"lead", "qualified", "customer"}
    linked = sum(1 for c in seeded["contacts"] if c["organization_id"])
    assert linked / len(seeded["contacts"]) > 0.8
    assert 35 <= len(seeded["deals"]) <= 45
    assert 130 <= len(seeded["activities"]) <= 175
    types = {a["type"] for a in seeded["activities"]}
    assert types == {"note", "call", "email", "stage_change"}


def test_deals_shape(seeded, pinned_today):
    """SEED-06, SEED-07, SEED-08, SEED-09, SEED-10"""
    active = [d for d in seeded["deals"] if d["is_active"]]
    per_stage = Counter(d["stage"] for d in active)
    assert all(per_stage[s] >= 3 for s in db.STAGES), per_stage
    won_months = {
        (d["close_date"].year, d["close_date"].month) for d in active if d["stage"] == "won"
    }
    assert len(won_months) >= 4
    assert all(d["close_date"] <= pinned_today for d in active if d["stage"] == "won")
    late = [d for d in active if _open(d) and d["close_date"] < pinned_today]
    assert len(late) >= 4
    upcoming = [d for d in active if _open(d) and d["close_date"] >= pinned_today]
    assert all((d["close_date"] - pinned_today).days <= 92 for d in upcoming)
    assert all(2000 <= d["value"] <= 150000 for d in seeded["deals"])
    assert all(d["probability"] == rules.STAGE_PROBABILITY[d["stage"]] for d in seeded["deals"])


def test_follow_ups(seeded, engine, pinned_today):
    """SEED-11"""
    from backend.app import queries

    with engine.connect() as conn:
        rows = conn.execute(queries.open_followups()).mappings().all()
    overdue = [r for r in rows if r["follow_up_date"] < pinned_today]
    upcoming = [r for r in rows if r["follow_up_date"] >= pinned_today]
    assert 4 <= len(overdue) <= 7
    assert 6 <= len(upcoming) <= 10


def test_inactive_records(seeded):
    """SEED-12"""
    [org] = [o for o in seeded["organizations"] if not o["is_active"]]
    cascaded_contacts = [c for c in seeded["contacts"] if c["deactivated_with_org_id"] == org["id"]]
    cascaded_deals = [d for d in seeded["deals"] if d["deactivated_with_org_id"] == org["id"]]
    assert cascaded_contacts and all(not c["is_active"] for c in cascaded_contacts)
    assert cascaded_deals and all(d["stage"] in db.OPEN_STAGES for d in cascaded_deals)
    assert any(
        d["organization_id"] == org["id"] and d["stage"] == "won" and d["is_active"]
        for d in seeded["deals"]
    )
    lone_contacts = [
        c for c in seeded["contacts"] if not c["is_active"] and not c["deactivated_with_org_id"]
    ]
    lone_deals = [
        d for d in seeded["deals"] if not d["is_active"] and not d["deactivated_with_org_id"]
    ]
    assert len(lone_contacts) == 1
    assert len(lone_deals) == 1


def test_stage_history_leads_to_current_stage(seeded):
    """SEED-11"""
    by_deal: dict[int, list[str]] = {}
    for a in seeded["activities"]:
        if a["type"] == "stage_change":
            by_deal.setdefault(a["deal_id"], []).append(a["description"])
    label = {v: k for k, v in rules.STAGE_LABEL.items()}
    for deal in seeded["deals"]:
        history = by_deal.get(deal["id"], [])
        if deal["stage"] == "new":
            assert history == []
            continue
        assert history, deal
        stage = "new"
        for entry in history:
            frm, to = entry.removeprefix("Moved from ").split(" to ")
            assert label[frm] == stage
            stage = label[to]
        assert stage == deal["stage"]


def _without_timestamps(rows):
    return [{k: v for k, v in r.items() if k not in ("created_at", "updated_at")} for r in rows]


def test_seed_is_deterministic_and_reset_restores(engine):
    """SEED-01"""
    seed.reset(engine)
    first = {t.name: _without_timestamps(_rows(engine, t)) for t in db.metadata.sorted_tables}
    with engine.begin() as conn:
        rules.create_organization(conn, {"name": "Changed"}, ALEX.id)
        rules.update_contact(conn, 1, {"name": "Someone else"}, ALEX.id)
    seed.reset(engine)
    second = {t.name: _without_timestamps(_rows(engine, t)) for t in db.metadata.sorted_tables}
    assert first == second


@pytest.mark.parametrize("day", [date(2026, 3, 1), date(2026, 1, 31), date(2026, 12, 31)])
def test_seed_works_on_awkward_days(engine, day):
    """SEED-02: dates are relative to the day it runs, including the 1st and the 31st."""
    clock.pin(day)
    seed.reset(engine)
    rows = _rows(engine, deals)
    won = [d for d in rows if d["stage"] == "won" and d["is_active"]]
    assert all(d["close_date"] <= day for d in won)
    assert any(d["close_date"].month == day.month and d["close_date"].year == day.year for d in won)
    created = [a["occurred_at"].date() for a in _rows(engine, activities)]
    assert max(created) <= day


def test_new_database_is_seeded_on_startup(db_file):
    """SEED-01"""
    from fastapi.testclient import TestClient

    from backend.app.main import app

    with TestClient(app) as client:
        assert client.get("/api/health").status_code == 200
    engine = db.get_engine()
    assert len(_rows(engine, organizations)) == 15


def test_every_sample_record_is_added_by_sample_data(seeded, engine):
    """SEED-13: every record and activity, stage changes included."""
    for rows in seeded.values():
        assert {r["created_by"] for r in rows} == {SAMPLE_USER_ID}
        assert {r["updated_by"] for r in rows} == {SAMPLE_USER_ID}
    [sample] = [u for u in _rows_by_id(engine) if u["id"] == SAMPLE_USER_ID]
    assert sample["name"] == "Sample data"


def _rows_by_id(engine):
    with engine.connect() as conn:
        return [dict(r) for r in conn.execute(select(users)).mappings()]


def test_reset_keeps_people_who_signed_in(engine):
    """SEED-01: `npm run seed` wipes the records but not the people, so sessions still work."""
    seed.reset(engine)
    ids = {u["id"] for u in _rows_by_id(engine)}
    assert {ALEX.id, SAMPLE_USER_ID} <= ids
    assert len(_rows(engine, organizations)) == 15


def test_reset_refuses_postgres():
    """SEED-01: the seed never resets Supabase."""
    engine = db.make_engine("postgresql+psycopg://nobody@localhost:1/none")
    with pytest.raises(seed.RefusedOnPostgres):
        seed.reset(engine)


def test_seed_command_uses_the_local_file_whatever_the_settings(db_file, monkeypatch):
    """SEED-01: `npm run seed` resets the SQLite file even when Supabase settings exist."""
    from backend.app import settings

    supabase = settings.Settings(
        mode="supabase",
        database_url="postgresql+psycopg://nobody@localhost:1/none",
        supabase_url="https://example.supabase.co",
        publishable_key="sb_publishable_x",
    )
    monkeypatch.setattr(db, "get_settings", lambda: supabase)
    seed.main()
    local = db.make_engine(db_file)
    assert len(_rows(local, organizations)) == 15
    local.dispose()


def test_startup_seeds_only_an_empty_database(db_file):
    """SEED-01: a restart doesn't seed again, and a database with records isn't touched."""
    from fastapi.testclient import TestClient

    from backend.app.main import app

    with TestClient(app):
        pass
    engine = db.get_engine()
    with engine.begin() as conn:
        rules.create_organization(conn, {"name": "Kept"}, SAMPLE_USER_ID)
    with TestClient(app):
        pass
    names = [o["name"] for o in _rows(engine, organizations)]
    assert len(names) == 16
    assert "Kept" in names


def _delivery_rows(engine):
    from backend.app import queries

    with engine.connect() as conn:
        return [dict(r) for r in conn.execute(queries.delivery_rows()).mappings()]


def test_deliveries_shape(seeded, engine, pinned_today):
    """SEED-14: every won deal listed; all four statuses, Completed twice, about a third Not
    started; percentages rise by date; dates after the close date and never after today."""
    from backend.app.db import deliveries, delivery_stages, delivery_updates

    won = [d for d in seeded["deals"] if d["is_active"] and d["stage"] == "won"]
    listed = _delivery_rows(engine)
    assert {r["id"] for r in listed} == {d["id"] for d in won}
    statuses = Counter(r["status"] for r in listed)
    assert set(statuses) == {"not_started", "started", "work_in_progress", "completed"}
    assert statuses["completed"] == 2
    assert abs(statuses["not_started"] - len(won) / 3) <= 1
    assert statuses["work_in_progress"] > statuses["started"]

    close = {d["id"]: d["close_date"] for d in won}
    delivery_deal = {r["id"]: r["deal_id"] for r in _rows(engine, deliveries)}
    updates = _rows(engine, delivery_updates)
    per_delivery: dict[int, list[dict]] = {}
    for update in updates:
        per_delivery.setdefault(update["delivery_id"], []).append(update)
        assert close[delivery_deal[update["delivery_id"]]] < update["reported_on"] <= pinned_today
    for found in per_delivery.values():
        ordered = sorted(found, key=lambda u: (u["reported_on"], u["id"]))
        percents = [u["percent_complete"] for u in ordered]
        assert percents == sorted(percents)
    in_progress = [r for r in listed if r["status"] == "work_in_progress"]
    counts = [len(per_delivery[r["delivery_id"]]) for r in in_progress]
    assert all(1 <= n <= 4 for n in counts)
    # Spread across the range, not left to chance, so the list shows low and high percentages
    assert {1, 4} <= set(counts)

    stage_names = {s["id"]: s["name"] for s in _rows(engine, delivery_stages)}
    used = {stage_names[u["delivery_stage_id"]] for u in updates}
    assert used == {*db.STARTING_DELIVERY_STAGES, "Data migration"}


def test_deliveries_are_added_by_sample_data(seeded, engine):
    """SEED-13"""
    from backend.app.db import deliveries, delivery_stages, delivery_updates

    for table in (deliveries, delivery_updates):
        for row in _rows(engine, table):
            assert (row["created_by"], row["updated_by"]) == (SAMPLE_USER_ID, SAMPLE_USER_ID)
    assert {s["created_by"] for s in _rows(engine, delivery_stages)} == {SAMPLE_USER_ID}
