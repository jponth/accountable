"""Deterministic sample data, with dates relative to today.

`python -m backend.app.seed` wipes the database and seeds it again."""

import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, Engine, select, update

from . import clock, db, rules
from .db import contacts, deals

ORGANIZATIONS = [
    ("Northwind Analytics", "northwindanalytics.com", "Software"),
    ("Brightline Health", "brightlinehealth.com", "Healthcare"),
    ("Keystone Fabrication", "keystonefab.com", "Manufacturing"),
    ("Cobalt Freight", "cobaltfreight.com", "Logistics"),
    ("Juniper Retail Group", "juniperretail.com", "Retail"),
    ("Ledgerwise Capital", "ledgerwise.com", "Finance"),
    ("Summit Learning", "summitlearning.org", "Education"),
    ("Tidewater Energy", "tidewaterenergy.com", "Energy"),
    ("Pixelforge Studios", "pixelforge.io", "Software"),
    ("Meridian Clinics", "meridianclinics.com", "Healthcare"),
    ("Ironbridge Components", "ironbridgecomponents.com", "Manufacturing"),
    ("Swiftlane Couriers", "swiftlane.com", "Logistics"),
    ("Oakhurst Home Goods", "oakhursthome.com", "Retail"),
    ("Granite Ridge Insurance", "graniteridge.com", "Finance"),
    ("Harbor & Pine Outfitters", "harborandpine.com", "Retail"),
]
INACTIVE_ORG_INDEX = 14

ORG_NOTES = [
    "Prefers quarterly check-ins. Budget cycle starts in January.",
    "Procurement needs three quotes for anything over $50,000.",
    "Met at the regional trade show. Strong interest in reporting.",
    None,
    None,
]

FIRST_NAMES = [
    "Ava",
    "Liam",
    "Maya",
    "Noah",
    "Priya",
    "Ethan",
    "Sofia",
    "Lucas",
    "Amara",
    "Owen",
    "Chloe",
    "Mateo",
    "Hannah",
    "Daniel",
    "Zara",
    "Isaac",
    "Leah",
    "Marcus",
    "Nina",
    "Caleb",
    "Grace",
    "Ravi",
    "Elena",
    "Jonah",
    "Tessa",
    "Andre",
    "Mei",
    "Felix",
    "Rosa",
    "Samuel",
]
LAST_NAMES = [
    "Patel",
    "Nguyen",
    "Okafor",
    "Lindqvist",
    "Garcia",
    "Brennan",
    "Kowalski",
    "Haddad",
    "Moreau",
    "Tanaka",
    "Silva",
    "Fischer",
    "Adeyemi",
    "Russo",
    "Chen",
    "Walsh",
    "Ibrahim",
    "Novak",
    "Duarte",
    "Larsen",
]
JOB_TITLES = [
    "Head of Operations",
    "IT Director",
    "CFO",
    "Procurement Manager",
    "VP Sales",
    "Operations Manager",
    "CTO",
    "Finance Director",
    "Office Manager",
    "COO",
    "Head of Customer Success",
    "Purchasing Lead",
]
PRODUCTS = [
    "CRM rollout",
    "Annual licence",
    "Support renewal",
    "Data migration",
    "Analytics add-on",
    "Fleet tracking",
    "Onboarding package",
    "Integration project",
    "Training programme",
    "Platform upgrade",
    "Pilot expansion",
    "Security review",
    "Reporting suite",
]

TOPICS = [
    "pricing",
    "the rollout plan",
    "contract terms",
    "next quarter's budget",
    "the pilot results",
    "integration needs",
    "support hours",
    "the security questionnaire",
]
CALLS = [
    "Call with {first} about {topic}",
    "Discovery call with {first}",
    "Quick call with {first} to go over {topic}",
]
EMAILS = [
    "Sent {first} a summary of {topic}",
    "Emailed {first} the updated quote",
    "Replied to {first}'s questions on {topic}",
]
NOTES = [
    "{first} mentioned they are reviewing {topic}",
    "Met {first} for coffee, discussed {topic}",
    "{first} asked for references from similar customers",
]
FOLLOW_UPS = [
    "Send revised proposal to {first}",
    "Chase signed contract from {first}",
    "Book a demo with {first}'s team",
    "Call {first} to confirm budget",
    "Share case study with {first}",
    "Check in with {first} on {topic}",
    "Send onboarding plan to {first}",
    "Confirm start date with {first}",
    "Follow up with {first} on {topic}",
    "Ask {first} for procurement contact",
    "Send pricing options to {first}",
    "Arrange site visit with {first}",
    "Get feedback from {first} on the pilot",
]

OPEN_PATH = ["qualified", "proposal", "negotiation"]


def _month_end(start: date) -> date:
    return clock.month_start(start, -1) - timedelta(days=1)


def _at(day: date, rng: random.Random) -> datetime:
    return datetime.combine(day, time(rng.randint(8, 17), rng.choice([0, 15, 30, 45])))


def _days_between(start: date, end: date, count: int, rng: random.Random) -> list[date]:
    """`count` increasing dates between start and end (inclusive)."""
    span = max((end - start).days, 0)
    offsets = sorted(rng.randint(0, span) for _ in range(count))
    return [start + timedelta(days=o) for o in offsets]


def seed(engine: Engine) -> None:
    rng = random.Random(42)
    today = clock.today()
    with engine.begin() as conn:
        _seed(conn, rng, today)


def _seed(conn: Connection, rng: random.Random, today: date) -> None:
    # Organizations
    org_ids = []
    for index, (name, website, industry) in enumerate(ORGANIZATIONS):
        org_ids.append(
            rules.create_organization(
                conn,
                {
                    "name": name,
                    "website": f"https://{website}",
                    "industry": industry,
                    "notes": ORG_NOTES[index % len(ORG_NOTES)],
                },
            )
        )

    # Contacts: about 3 per organization, plus a few on their own
    contact_rows: list[dict] = []
    used_names: set[str] = set()

    def new_name() -> tuple[str, str]:
        while True:
            first, last = rng.choice(FIRST_NAMES), rng.choice(LAST_NAMES)
            if f"{first} {last}" not in used_names:
                used_names.add(f"{first} {last}")
                return first, last

    def add_contact(org_index: int | None) -> None:
        first, last = new_name()
        domain = ORGANIZATIONS[org_index][1] if org_index is not None else "mail.com"
        status = rng.choices(["lead", "qualified", "customer"], weights=[45, 35, 20])[0]
        created = _at(today - timedelta(days=rng.randint(120, 200)), rng)
        contact_id = rules.create_contact(
            conn,
            {
                "name": f"{first} {last}",
                "email": f"{first.lower()}.{last.lower()}@{domain}",
                "phone": f"+1 (555) {rng.randint(200, 989)}-{rng.randint(1000, 9999)}",
                "job_title": rng.choice(JOB_TITLES) if org_index is not None else None,
                "organization_id": org_ids[org_index] if org_index is not None else None,
                "status": status,
            },
            at=created,
        )
        contact_rows.append({"id": contact_id, "first": first, "org_index": org_index})

    for org_index in range(len(ORGANIZATIONS)):
        for _ in range(3 if org_index % 4 else 4):
            add_contact(org_index)
    while len(contact_rows) < 50:
        add_contact(None)

    def contacts_of(org_index: int) -> list[dict]:
        return [c for c in contact_rows if c["org_index"] == org_index]

    # Deals. Each plan entry: (stage, final date or None for open deals)
    active_orgs = [i for i in range(len(ORGANIZATIONS)) if i != INACTIVE_ORG_INDEX]
    plans: list[tuple[str, int, date | None]] = []

    won_per_month = [1, 2, 2, 2, 3, 2]  # oldest month first; the last is this month
    for slot, count in enumerate(won_per_month):
        months_back = len(won_per_month) - 1 - slot
        start = clock.month_start(today, months_back)
        end = today if months_back == 0 else _month_end(start)
        for day in _days_between(start, end, count, rng):
            plans.append(("won", rng.choice(active_orgs), day))
    for _ in range(5):
        lost_day = today - timedelta(days=rng.randint(5, 170))
        plans.append(("lost", rng.choice(active_orgs), lost_day))
    for stage, count in (("new", 6), ("qualified", 6), ("proposal", 6), ("negotiation", 5)):
        for _ in range(count):
            plans.append((stage, rng.choice(active_orgs), None))
    # The organization that will be made inactive: two open deals and a won deal last month
    last_month = clock.month_start(today, 1)
    plans.append(("won", INACTIVE_ORG_INDEX, last_month + timedelta(days=9)))
    plans.append(("proposal", INACTIVE_ORG_INDEX, None))
    plans.append(("new", INACTIVE_ORG_INDEX, None))

    deal_rows: list[dict] = []
    value_tiers = [
        2000,
        4500,
        8000,
        12500,
        18000,
        24000,
        32000,
        45000,
        60000,
        85000,
        120000,
        150000,
    ]
    for stage, org_index, final_day in plans:
        org_contacts = contacts_of(org_index)
        main = rng.choice(org_contacts) if org_contacts and rng.random() < 0.9 else None
        value = rng.choice(value_tiers)
        if final_day is not None:
            created_day = final_day - timedelta(days=rng.randint(20, 70))
        else:
            created_day = today - timedelta(days=rng.randint(10, 90))
        deal_id = rules.create_deal(
            conn,
            {
                "name": f"{ORGANIZATIONS[org_index][0].split()[0]} {rng.choice(PRODUCTS).lower()}",
                "organization_id": org_ids[org_index],
                "contact_id": main["id"] if main else None,
                "stage": "new",
                "value": value,
            },
            at=_at(created_day, rng),
        )
        # Walk the deal through its stage history
        if stage == "won":
            path = [s for s in OPEN_PATH if rng.random() < 0.85 or s == "negotiation"] + ["won"]
        elif stage == "lost":
            path = OPEN_PATH[: rng.randint(0, 3)] + ["lost"]
        elif stage == "new":
            path = []
        else:
            path = OPEN_PATH[: OPEN_PATH.index(stage) + 1]
        last_day = final_day if final_day is not None else today - timedelta(days=1)
        last_day = max(last_day, created_day)
        if path:
            days = _days_between(created_day + timedelta(days=1), last_day, len(path), rng)
            if final_day is not None:
                days[-1] = final_day
            for next_stage, day in zip(path, days, strict=True):
                rules.apply_stage_change(conn, deal_id, next_stage, at=_at(min(day, today), rng))
        deal_rows.append(
            {
                "id": deal_id,
                "stage": stage,
                "org_index": org_index,
                "contact": main,
                "created": created_day,
            }
        )

    # Open deals: close dates over the next 3 months, with 5 running late
    open_rows = [d for d in deal_rows if d["stage"] in db.OPEN_STAGES]
    late_candidates = [d for d in open_rows if d["org_index"] != INACTIVE_ORG_INDEX]
    late_ids = {d["id"] for d in rng.sample(late_candidates, 5)}
    for deal in open_rows:
        if deal["id"] in late_ids:
            close = today - timedelta(days=rng.randint(2, 25))
        else:
            close = today + timedelta(days=rng.randint(5, 90))
        conn.execute(update(deals).where(deals.c.id == deal["id"]).values(close_date=close))

    # Tidy pipeline order: each column ordered by close date
    for stage in db.STAGES:
        ids = conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == stage)
            .order_by(deals.c.close_date, deals.c.id)
        ).scalars()
        for position, deal_id in enumerate(ids, start=1):
            conn.execute(
                update(deals).where(deals.c.id == deal_id).values(position=float(position))
            )

    # Activities: notes, calls and emails across contacts and deals
    def describe(templates: list[str], first: str) -> str:
        return rng.choice(templates).format(first=first, topic=rng.choice(TOPICS))

    active_contacts = [c for c in contact_rows if c["org_index"] != INACTIVE_ORG_INDEX]
    active_deals = [
        d for d in deal_rows if d["org_index"] != INACTIVE_ORG_INDEX and d["id"] not in late_ids
    ]
    # One contact and one deal that will be made inactive on their own
    lone_contact = next(
        c for c in reversed(active_contacts) if not any(d["contact"] is c for d in deal_rows)
    )
    lone_deal = next(d for d in reversed(active_deals) if d["stage"] in ("new", "qualified"))
    active_contacts.remove(lone_contact)
    active_deals.remove(lone_deal)

    def log(kind: str, target: dict, on_deal: bool, day: date, follow_up=None, done=False):
        first = (
            (target["contact"] or {"first": "the team"})["first"] if on_deal else target["first"]
        )
        templates = {"call": CALLS, "email": EMAILS, "note": NOTES}[kind]
        description = describe(FOLLOW_UPS if follow_up else templates, first)
        rules.log_activity(
            conn,
            {
                "type": kind,
                "deal_id": target["id"] if on_deal else None,
                "contact_id": None if on_deal else target["id"],
                "description": description,
                "occurred_at": _at(day, rng),
                "follow_up_date": follow_up,
                "follow_up_done": done,
            },
            at=_at(day, rng),
        )

    for _ in range(46):
        kind = rng.choice(["note", "call", "email"])
        if rng.random() < 0.5:
            deal = rng.choice(deal_rows)
            day = deal["created"] + timedelta(
                days=rng.randint(0, max((today - deal["created"]).days, 0))
            )
            log(kind, deal, True, min(day, today))
        else:
            contact = rng.choice(contact_rows)
            log(kind, contact, False, today - timedelta(days=rng.randint(0, 120)))

    # Follow-ups on active records: 5 overdue, 8 upcoming, 6 already done
    for index in range(19):
        kind = rng.choice(["call", "email", "note"])
        on_deal = index % 2 == 0
        target = rng.choice(active_deals if on_deal else active_contacts)
        if index < 5:
            due = today - timedelta(days=rng.randint(1, 12))
            done = False
        elif index < 13:
            due = today + timedelta(days=rng.randint(0, 14))
            done = False
        else:
            due = today - timedelta(days=rng.randint(1, 30))
            done = True
        logged = min(due, today) - timedelta(days=rng.randint(3, 14))
        log(kind, target, on_deal, logged, follow_up=due, done=done)

    # A few inactive records, so "Show inactive" has something to show
    rules.deactivate_organization(conn, org_ids[INACTIVE_ORG_INDEX])
    rules.deactivate(conn, contacts, lone_contact["id"])
    rules.deactivate(conn, deals, lone_deal["id"])


def reset(engine: Engine) -> None:
    """Wipe every table and seed the sample data again."""
    db.drop_all(engine)
    db.create_all(engine)
    seed(engine)


def main() -> None:
    engine = db.get_engine()
    reset(engine)
    with engine.connect() as conn:
        counts = {
            t.name: conn.execute(select(t.c.id)).all().__len__()
            for t in (db.organizations, db.contacts, db.deals, db.activities)
        }
    print(f"Seeded {db.db_path()}: " + ", ".join(f"{n} {k}" for k, n in counts.items()))


if __name__ == "__main__":
    main()
