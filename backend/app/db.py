"""Engine and table definitions (SQLAlchemy Core)."""

import os
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    inspect,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
STATUSES = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email", "stage_change")

metadata = MetaData()


def _in_list(column: str, values: tuple[str, ...]) -> str:
    quoted = ", ".join(f"'{v}'" for v in values)
    return f"{column} IN ({quoted})"


def _common() -> list[Column]:
    return [
        Column("id", Integer, primary_key=True, autoincrement=True),
        Column("is_active", Boolean, nullable=False, default=True, index=True),
        Column("created_at", DateTime, nullable=False),
        Column("updated_at", DateTime, nullable=False),
    ]


organizations = Table(
    "organizations",
    metadata,
    *_common(),
    Column("name", String(200), nullable=False, index=True),
    Column("website", String(500)),
    Column("industry", String(100)),
    Column("notes", Text),
)

contacts = Table(
    "contacts",
    metadata,
    *_common(),
    Column("name", String(200), nullable=False, index=True),
    Column("email", String(254)),
    Column("phone", String(50)),
    Column("job_title", String(100)),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        index=True,
    ),
    Column("status", String(20), nullable=False, default="lead", index=True),
    Column(
        "deactivated_with_org_id",
        Integer,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        index=True,
    ),
    CheckConstraint(_in_list("status", STATUSES), name="ck_contacts_status"),
)

deals = Table(
    "deals",
    metadata,
    *_common(),
    Column("name", String(200), nullable=False, index=True),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    ),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="RESTRICT"), index=True),
    Column("stage", String(20), nullable=False, default="new"),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, index=True),
    Column("position", Float, nullable=False),
    Column(
        "deactivated_with_org_id",
        Integer,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        index=True,
    ),
    CheckConstraint(_in_list("stage", STAGES), name="ck_deals_stage"),
    CheckConstraint("value >= 0", name="ck_deals_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability"),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    *_common(),
    Column("type", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="RESTRICT"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="RESTRICT"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False, index=True),
    Column("follow_up_date", Date, index=True),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    CheckConstraint(_in_list("type", ACTIVITY_TYPES), name="ck_activities_type"),
    CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="ck_activities_link"),
)


def db_path() -> Path:
    env = os.environ.get("ACCOUNTABLE_DB_PATH")
    return Path(env) if env else DEFAULT_DB_PATH


def make_engine(path: Path | str) -> Engine:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_conn, _record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


_engine: Engine | None = None
_engine_path: Path | None = None


def get_engine() -> Engine:
    """The app's engine, for the path in ACCOUNTABLE_DB_PATH (or the default)."""
    global _engine, _engine_path
    path = db_path()
    if _engine is None or _engine_path != path:
        if _engine is not None:
            _engine.dispose()
        _engine = make_engine(path)
        _engine_path = path
    return _engine


def reset_engine() -> None:
    global _engine, _engine_path
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _engine_path = None


def is_new_database(engine: Engine) -> bool:
    return not inspect(engine).has_table("organizations")


def create_all(engine: Engine) -> None:
    metadata.create_all(engine)


def drop_all(engine: Engine) -> None:
    metadata.drop_all(engine)
