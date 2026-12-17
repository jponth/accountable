"""Deterministic sample data, with dates relative to today, all added by "Sample data" (SEED-13).

`python -m backend.app.seed` wipes the local SQLite file and seeds it again. It never touches
Supabase, whatever `.env` holds (SEED-01)."""

import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, Engine, insert, inspect, select, update

from . import clock, db, rules
from .db import (
    SAMPLE_USER_ID,
    contacts,
    deals,
    deliveries,
    delivery_stages,
    delivery_updates,
    stage_key,
    users,
)

BY = SAMPLE_USER_ID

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

PROJECT_MANAGERS = ["Raj Okafor", "Mei Chen", "Tessa Walsh", "Andre Silva", "Priya Lindqvist"]
# SEED-14: the five starting delivery stages and one added name, with the range of percentage
# reached at each, in the order the work goes
DELIVERY_STEPS = [
    ("Planning", 5, 15),
    ("Design", 20, 35),
    ("Data migration", 40, 50),
    ("Build", 55, 75),
    ("Test", 80, 95),
    ("Handover", 100, 100),
]
STARTED_DELIVERIES, COMPLETED_DELIVERIES = 3, 2


def _month_end(start: date) -> date:
    return clock.month_start(start, -1) - timedelta(days=1)


def _at(day: date, rng: random.Random) -> datetime:
    return datetime.combine(day, time(rng.randint(8, 17), rng.choice([0, 15, 30, 45])))


def _days_between(start: date, end: date, count: int, rng: random.Random) -> list[date]:
    """`count` increasing dates between start and end (inclusive)."""
    span = max((end - start).days, 0)
    offsets = sorted(rng.randint(0, span) for _ in range(count))
    return [start + timedelta(days=o) for o in offsets]


VALUE_TIERS = [2000, 4500, 8000, 12500, 18000, 24000, 32000, 45000, 60000, 85000, 120000, 150000]
WON_PER_MONTH = [1, 2, 2, 2, 3, 2]  # oldest month first; the last is this month
OPEN_DEAL_COUNTS = (("new", 6), ("qualified", 6), ("proposal", 6), ("negotiation", 5))
LATE_DEAL_COUNT = 5
LOGGED_ACTIVITY_COUNT = 46
# Follow-ups on active records, in this order: overdue, upcoming, already done
OVERDUE_FOLLOW_UPS, UPCOMING_FOLLOW_UPS, DONE_FOLLOW_UPS = 5, 8, 6


def seed(engine: Engine) -> None:
    with engine.begin() as conn:
        db.ensure_sample_user(conn)
        _Seeder(conn, random.Random(42), clock.today()).run()


class _Seeder:
    """Builds the sample data step by step. The steps share one random generator, so they
    must run in the same order every time for the data to stay the same."""

    def __init__(self, conn: Connection, rng: random.Random, today: date) -> None:
        self.conn = conn
        self.rng = rng
        self.today = today
        self.org_ids: list[int] = []
        self.contact_rows: list[dict] = []
        self.deal_rows: list[dict] = []
        self.used_names: set[str] = set()
        self.late_ids: set[int] = set()
        # Records that follow-ups are logged against: active ones, and deals that are not late
        self.active_contacts: list[dict] = []
        self.active_deals: list[dict] = []

    def run(self) -> None:
        self.add_organizations()
        self.add_contacts()
        for stage, org_index, final_day in self.deal_plans():
            self.add_deal(stage, org_index, final_day)
        self.set_close_dates()
        self.order_columns_by_close_date()
        lone_contact, lone_deal = self.pick_lone_records()
        self.log_activities()
        self.log_follow_ups()
        # A few inactive records, so "Show inactive" has something to show
        rules.deactivate_organization(self.conn, self.org_ids[INACTIVE_ORG_INDEX], BY)
        rules.deactivate(self.conn, contacts, lone_contact["id"], BY)
        rules.deactivate(self.conn, deals, lone_deal["id"], BY)
        self.add_deliveries()

    # ------------------------------------------------------------ organizations and contacts

    def add_organizations(self) -> None:
        for index, (name, website, industry) in enumerate(ORGANIZATIONS):
            org = {
                "name": name,
                "website": f"https://{website}",
                "industry": industry,
                "notes": ORG_NOTES[index % len(ORG_NOTES)],
            }
            self.org_ids.append(rules.create_organization(self.conn, org, BY))

    def add_contacts(self) -> None:
        """About 3 per organization, plus a few on their own."""
        for org_index in range(len(ORGANIZATIONS)):
            for _ in range(3 if org_index % 4 else 4):
                self.add_contact(org_index)
        while len(self.contact_rows) < 50:
            self.add_contact(None)

    def new_name(self) -> tuple[str, str]:
        while True:
            first, last = self.rng.choice(FIRST_NAMES), self.rng.choice(LAST_NAMES)
            if f"{first} {last}" not in self.used_names:
                self.used_names.add(f"{first} {last}")
                return first, last

    def add_contact(self, org_index: int | None) -> None:
        rng = self.rng
        first, last = self.new_name()
        has_org = org_index is not None
        domain = ORGANIZATIONS[org_index][1] if has_org else "mail.com"
        status = rng.choices(["lead", "qualified", "customer"], weights=[45, 35, 20])[0]
        created = _at(self.today - timedelta(days=rng.randint(120, 200)), rng)
        contact_id = rules.create_contact(
            self.conn,
            {
                "name": f"{first} {last}",
                "email": f"{first.lower()}.{last.lower()}@{domain}",
                "phone": f"+1 (555) {rng.randint(200, 989)}-{rng.randint(1000, 9999)}",
                "job_title": rng.choice(JOB_TITLES) if has_org else None,
                "organization_id": self.org_ids[org_index] if has_org else None,
                "status": status,
            },
            BY,
            at=created,
        )
        self.contact_rows.append({"id": contact_id, "first": first, "org_index": org_index})

    # ------------------------------------------------------------ deals

    def deal_plans(self) -> list[tuple[str, int, date | None]]:
        """Each plan: (stage, organization index, final date or None for open deals)."""
        rng, today = self.rng, self.today
        active_orgs = [i for i in range(len(ORGANIZATIONS)) if i != INACTIVE_ORG_INDEX]
        plans: list[tuple[str, int, date | None]] = []
        for slot, count in enumerate(WON_PER_MONTH):
            months_back = len(WON_PER_MONTH) - 1 - slot
            start = clock.month_start(today, months_back)
            end = today if months_back == 0 else _month_end(start)
            for day in _days_between(start, end, count, rng):
                plans.append(("won", rng.choice(active_orgs), day))
        for _ in range(5):
            lost_day = today - timedelta(days=rng.randint(5, 170))
            plans.append(("lost", rng.choice(active_orgs), lost_day))
        for stage, count in OPEN_DEAL_COUNTS:
            plans.extend((stage, rng.choice(active_orgs), None) for _ in range(count))
        # The organization that will be made inactive: two open deals and a won deal last month
        last_month = clock.month_start(today, 1)
        plans.append(("won", INACTIVE_ORG_INDEX, last_month + timedelta(days=9)))
        plans.append(("proposal", INACTIVE_ORG_INDEX, None))
        plans.append(("new", INACTIVE_ORG_INDEX, None))
        return plans

    def add_deal(self, stage: str, org_index: int, final_day: date | None) -> None:
        rng = self.rng
        org_contacts = [c for c in self.contact_rows if c["org_index"] == org_index]
        main = rng.choice(org_contacts) if org_contacts and rng.random() < 0.9 else None
        value = rng.choice(VALUE_TIERS)
        if final_day is not None:
            created_day = final_day - timedelta(days=rng.randint(20, 70))
        else:
            created_day = self.today - timedelta(days=rng.randint(10, 90))
        deal_id = rules.create_deal(
            self.conn,
            {
                "name": f"{ORGANIZATIONS[org_index][0].split()[0]} {rng.choice(PRODUCTS).lower()}",
                "organization_id": self.org_ids[org_index],
                "contact_id": main["id"] if main else None,
                "stage": "new",
                "value": value,
            },
            BY,
            at=_at(created_day, rng),
        )
        self.walk_stage_history(deal_id, stage, created_day, final_day)
        self.deal_rows.append(
            {
                "id": deal_id,
                "stage": stage,
                "org_index": org_index,
                "contact": main,
                "created": created_day,
            }
        )

    def stage_path(self, stage: str) -> list[str]:
        """The stages a deal passes through after New to reach `stage`."""
        if stage == "won":
            rng = self.rng
            return [s for s in OPEN_PATH if rng.random() < 0.85 or s == "negotiation"] + ["won"]
        if stage == "lost":
            return OPEN_PATH[: self.rng.randint(0, 3)] + ["lost"]
        if stage == "new":
            return []
        return OPEN_PATH[: OPEN_PATH.index(stage) + 1]

    def walk_stage_history(
        self, deal_id: int, stage: str, created_day: date, final_day: date | None
    ) -> None:
        path = self.stage_path(stage)
        if not path:
            return
        today = self.today
        last_day = final_day if final_day is not None else today - timedelta(days=1)
        last_day = max(last_day, created_day)
        days = _days_between(created_day + timedelta(days=1), last_day, len(path), self.rng)
        if final_day is not None:
            days[-1] = final_day
        for next_stage, day in zip(path, days, strict=True):
            rules.apply_stage_change(
                self.conn, deal_id, next_stage, BY, at=_at(min(day, today), self.rng)
            )

    def set_close_dates(self) -> None:
        """Open deals close over the next 3 months, with a few running late."""
        rng, today = self.rng, self.today
        open_rows = [d for d in self.deal_rows if d["stage"] in db.OPEN_STAGES]
        late_candidates = [d for d in open_rows if d["org_index"] != INACTIVE_ORG_INDEX]
        self.late_ids = {d["id"] for d in rng.sample(late_candidates, LATE_DEAL_COUNT)}
        for deal in open_rows:
            if deal["id"] in self.late_ids:
                close = today - timedelta(days=rng.randint(2, 25))
            else:
                close = today + timedelta(days=rng.randint(5, 90))
            self.conn.execute(
                update(deals).where(deals.c.id == deal["id"]).values(close_date=close)
            )

    def order_columns_by_close_date(self) -> None:
        for stage in db.STAGES:
            ids = self.conn.execute(
                select(deals.c.id)
                .where(deals.c.stage == stage)
                .order_by(deals.c.close_date, deals.c.id)
            ).scalars()
            for position, deal_id in enumerate(ids, start=1):
                self.conn.execute(
                    update(deals).where(deals.c.id == deal_id).values(position=float(position))
                )

    # ------------------------------------------------------------ deliveries

    def add_deliveries(self) -> None:
        """SEED-14. The most recently won third are Not started, the next few Started, the two
        won longest ago Completed, and the rest Work in progress, so every update can fall
        after its deal's close date."""
        won = self.conn.execute(
            select(deals.c.id, deals.c.close_date)
            .where(deals.c.stage == "won", deals.c.is_active.is_(True))
            .order_by(deals.c.close_date.desc(), deals.c.id)
        ).all()
        not_started = len(won) // 3
        started = won[not_started : not_started + STARTED_DELIVERIES]
        in_progress = won[not_started + STARTED_DELIVERIES : len(won) - COMPLETED_DELIVERIES]
        completed = won[len(won) - COMPLETED_DELIVERIES :]
        for index, deal in enumerate([*started, *in_progress, *completed]):
            delivery_id = self.add_delivery(deal, PROJECT_MANAGERS[index % len(PROJECT_MANAGERS)])
            if deal in in_progress:
                # Spread from 1 to 4 updates, the longest running furthest along, so the list
                # shows the whole range of percentages rather than whatever the dice give
                count = 1 + in_progress.index(deal) * 4 // len(in_progress)
                self.add_delivery_updates(delivery_id, deal.close_date, count)
            elif deal in completed:
                self.add_delivery_updates(delivery_id, deal.close_date, len(DELIVERY_STEPS))

    def add_delivery(self, deal, project_manager: str) -> int:
        day = min(deal.close_date + timedelta(days=1), self.today)
        values = {"deal_id": deal.id, "project_manager": project_manager}
        statement = insert(deliveries).values(rules._stamp_new(values, BY, _at(day, self.rng)))
        return self.conn.execute(statement.returning(deliveries.c.id)).scalar_one()

    def add_delivery_updates(self, delivery_id: int, closed: date, count: int) -> None:
        """The first `count` steps, dated after the close date and never after today, with
        rising percentages. A Completed delivery takes every step, ending at 100%."""
        days = _days_between(closed + timedelta(days=1), self.today, count, self.rng)
        for (stage, low, high), day in zip(DELIVERY_STEPS[:count], days, strict=True):
            values = {
                "delivery_id": delivery_id,
                "delivery_stage_id": self.delivery_stage_id(stage),
                "percent_complete": self.rng.randint(low, high),
                "reported_on": day,
                "is_active": True,
            }
            stamp = rules._stamp_new(values, BY, _at(day, self.rng))
            self.conn.execute(insert(delivery_updates).values(stamp))

    def delivery_stage_id(self, name: str) -> int:
        query = select(delivery_stages.c.id).where(delivery_stages.c.name_key == stage_key(name))
        found = self.conn.execute(query).scalar()
        if found is not None:
            return found
        values = {"name": name, "name_key": stage_key(name), "created_at": clock.now()}
        statement = insert(delivery_stages).values(created_by=BY, **values)
        return self.conn.execute(statement.returning(delivery_stages.c.id)).scalar_one()

    # ------------------------------------------------------------ activities

    def pick_lone_records(self) -> tuple[dict, dict]:
        """One contact and one deal that will be made inactive on their own. They're taken
        out of the lists that follow-ups are logged against."""
        self.active_contacts = [
            c for c in self.contact_rows if c["org_index"] != INACTIVE_ORG_INDEX
        ]
        self.active_deals = [
            d
            for d in self.deal_rows
            if d["org_index"] != INACTIVE_ORG_INDEX and d["id"] not in self.late_ids
        ]
        lone_contact = next(
            c
            for c in reversed(self.active_contacts)
            if not any(d["contact"] is c for d in self.deal_rows)
        )
        lone_deal = next(
            d for d in reversed(self.active_deals) if d["stage"] in ("new", "qualified")
        )
        self.active_contacts.remove(lone_contact)
        self.active_deals.remove(lone_deal)
        return lone_contact, lone_deal

    def log_activities(self) -> None:
        """Notes, calls and emails across contacts and deals."""
        rng, today = self.rng, self.today
        for _ in range(LOGGED_ACTIVITY_COUNT):
            kind = rng.choice(["note", "call", "email"])
            if rng.random() < 0.5:
                deal = rng.choice(self.deal_rows)
                days_open = max((today - deal["created"]).days, 0)
                day = deal["created"] + timedelta(days=rng.randint(0, days_open))
                self.log(kind, deal, True, min(day, today))
            else:
                contact = rng.choice(self.contact_rows)
                self.log(kind, contact, False, today - timedelta(days=rng.randint(0, 120)))

    def log_follow_ups(self) -> None:
        rng = self.rng
        total = OVERDUE_FOLLOW_UPS + UPCOMING_FOLLOW_UPS + DONE_FOLLOW_UPS
        for index in range(total):
            kind = rng.choice(["call", "email", "note"])
            on_deal = index % 2 == 0
            target = rng.choice(self.active_deals if on_deal else self.active_contacts)
            due, done = self.follow_up_due(index)
            logged = min(due, self.today) - timedelta(days=rng.randint(3, 14))
            self.log(kind, target, on_deal, logged, follow_up=due, done=done)

    def follow_up_due(self, index: int) -> tuple[date, bool]:
        """Due date and done flag for the index-th follow-up."""
        rng, today = self.rng, self.today
        if index < OVERDUE_FOLLOW_UPS:
            return today - timedelta(days=rng.randint(1, 12)), False
        if index < OVERDUE_FOLLOW_UPS + UPCOMING_FOLLOW_UPS:
            return today + timedelta(days=rng.randint(0, 14)), False
        return today - timedelta(days=rng.randint(1, 30)), True

    def log(
        self,
        kind: str,
        target: dict,
        on_deal: bool,
        day: date,
        follow_up: date | None = None,
        done: bool = False,
    ) -> None:
        rng = self.rng
        if on_deal:
            first = (target["contact"] or {"first": "the team"})["first"]
        else:
            first = target["first"]
        templates = (
            FOLLOW_UPS if follow_up else {"call": CALLS, "email": EMAILS, "note": NOTES}[kind]
        )
        description = rng.choice(templates).format(first=first, topic=rng.choice(TOPICS))
        rules.log_activity(
            self.conn,
            {
                "type": kind,
                "deal_id": target["id"] if on_deal else None,
                "contact_id": None if on_deal else target["id"],
                "description": description,
                "occurred_at": _at(day, rng),
                "follow_up_date": follow_up,
                "follow_up_done": done,
            },
            BY,
            at=_at(day, rng),
        )


class RefusedOnPostgres(Exception):
    pass


def reset(engine: Engine) -> None:
    """Wipe every record and seed the sample data again. People who signed in are kept, so
    their sessions still work. Only ever on SQLite (SEED-01)."""
    if engine.dialect.name != "sqlite":
        raise RefusedOnPostgres("The seed only resets the local SQLite file, never Postgres.")
    people = []
    if inspect(engine).has_table("users"):
        with engine.connect() as conn:
            people = [dict(r) for r in conn.execute(select(users)).mappings()]
    db.rebuild(engine)
    with engine.begin() as conn:
        for person in people:
            if person["id"] != SAMPLE_USER_ID:
                conn.execute(insert(users).values(person))
    seed(engine)


def main() -> None:
    engine = db.make_engine(db.db_path())  # The local file, even when .env names Supabase
    reset(engine)
    with engine.connect() as conn:
        counts = {
            t.name: conn.execute(select(t.c.id)).all().__len__()
            for t in (db.organizations, db.contacts, db.deals, db.activities, db.deliveries)
        }
    print(f"Seeded {db.db_path()}: " + ", ".join(f"{n} {k}" for k, n in counts.items()))


if __name__ == "__main__":
    main()
