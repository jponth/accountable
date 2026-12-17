"""Engine and table definitions (SQLAlchemy Core)."""

import os
from pathlib import Path
from typing import Any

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
    UniqueConstraint,
    create_engine,
    event,
    insert,
    inspect,
    select,
)

from . import clock
from .settings import get_settings

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"
MIGRATIONS = REPO_ROOT / "backend" / "migrations"
MVP_REVISION = "0001"

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
STATUSES = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email", "stage_change")

SAMPLE_USER_ID = "sample-data"
SAMPLE_USER = {"id": SAMPLE_USER_ID, "name": "Sample data", "email": "sample-data@localhost"}

# Decision 24: the delivery stage list starts with these, in this order
STARTING_DELIVERY_STAGES = ("Planning", "Design", "Build", "Test", "Handover")

metadata = MetaData()

users = Table(
    "users",
    metadata,
    Column("id", String(64), primary_key=True),
    Column("name", Text, nullable=False),
    Column("email", Text, nullable=False),
    Column("last_seen_at", DateTime),
)


def _in_list(column: str, values: tuple[str, ...]) -> str:
    quoted = ", ".join(f"'{v}'" for v in values)
    return f"{column} IN ({quoted})"


def _common(table: str) -> list[Column]:
    return [
        Column("id", Integer, primary_key=True, autoincrement=True),
        Column("is_active", Boolean, nullable=False, default=True, index=True),
        Column("created_at", DateTime, nullable=False),
        Column("updated_at", DateTime, nullable=False),
        *_who(table),
    ]


def _who(table: str, columns: tuple[str, ...] = ("created_by", "updated_by")) -> list[Column]:
    """REC-01, RULE-16: who added the record and who last changed it."""
    return [
        Column(
            column,
            String(64),
            ForeignKey("users.id", ondelete="RESTRICT", name=f"fk_{table}_{column}"),
            nullable=False,
        )
        for column in columns
    ]


organizations = Table(
    "organizations",
    metadata,
    *_common("organizations"),
    Column("name", String(200), nullable=False, index=True),
    Column("website", String(500)),
    Column("industry", String(100)),
    Column("notes", Text),
)

contacts = Table(
    "contacts",
    metadata,
    *_common("contacts"),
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
    *_common("deals"),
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
    *_common("activities"),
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

# REC-08: one per deal at most. No is_active: it's active when its deal is (decision 23).
deliveries = Table(
    "deliveries",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="RESTRICT"), nullable=False),
    Column("project_manager", Text, nullable=False),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
    *_who("deliveries"),
    UniqueConstraint("deal_id", name="uq_deliveries_deal_id"),
)

# REC-10: one shared list that grows (decision 24)
delivery_stages = Table(
    "delivery_stages",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("name", Text, nullable=False),
    # The name trimmed and folded like search folds it, so names match ignoring case
    Column("name_key", Text, nullable=False),
    Column("created_at", DateTime, nullable=False),
    *_who("delivery_stages", ("created_by",)),
    UniqueConstraint("name_key", name="uq_delivery_stages_name_key"),
)

# REC-09
delivery_updates = Table(
    "delivery_updates",
    metadata,
    *_common("delivery_updates"),
    Column(
        "delivery_id",
        Integer,
        ForeignKey("deliveries.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    ),
    Column(
        "delivery_stage_id",
        Integer,
        ForeignKey("delivery_stages.id", ondelete="RESTRICT"),
        nullable=False,
    ),
    Column("percent_complete", Integer, nullable=False),
    Column("reported_on", Date, nullable=False),
    CheckConstraint(
        "percent_complete BETWEEN 0 AND 100", name="ck_delivery_updates_percent_complete"
    ),
)


def stage_key(name: str) -> str:
    """Decision 24: "build " and "BUILD" are the same delivery stage as "Build". Python's
    lower(), the same folding search uses (decision 19), so it's the same on both databases."""
    return name.strip().lower()


def db_path() -> Path:
    env = os.environ.get("ACCOUNTABLE_DB_PATH")
    return Path(env) if env else DEFAULT_DB_PATH


def database_url() -> str:
    """Supabase's Postgres when the settings say so, otherwise the local SQLite file."""
    return get_settings().database_url or f"sqlite:///{db_path()}"


def _fold_case(value: Any) -> Any:
    return value.lower() if isinstance(value, str) else value


# Supabase's transaction pooler (port 6543), the usual way in from Render, which has no IPv6,
# hands each transaction to any server connection, so a statement psycopg prepared on one isn't
# there on the next. Never preparing works with the pooler and with a direct connection alike.
POSTGRES_CONNECT_ARGS: dict[str, Any] = {"prepare_threshold": None}


def make_engine(target: Path | str) -> Engine:
    """An engine for a database URL, or for a SQLite file given as a path."""
    url = str(target)
    if "://" not in url:
        Path(url).parent.mkdir(parents=True, exist_ok=True)
        url = f"sqlite:///{url}"
    if not url.startswith("sqlite"):
        return create_engine(url, pool_pre_ping=True, connect_args=POSTGRES_CONNECT_ARGS)
    engine = create_engine(url)

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_conn, _record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()
        # Decision 19: SQLite's lower() only folds A to Z. Python's folds every letter, like
        # Postgres does, so search matches the same on both.
        dbapi_conn.create_function("lower", 1, _fold_case, deterministic=True)

    return engine


_engine: Engine | None = None
_engine_url: str | None = None


def get_engine() -> Engine:
    """The app's engine: Supabase's Postgres, or the SQLite file in ACCOUNTABLE_DB_PATH."""
    global _engine, _engine_url
    url = database_url()
    if _engine is None or _engine_url != url:
        if _engine is not None:
            _engine.dispose()
        # A plain path for SQLite, so make_engine creates its folder on a fresh checkout
        _engine = make_engine(get_settings().database_url or db_path())
        _engine_url = url
    return _engine


def reset_engine() -> None:
    global _engine, _engine_url
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _engine_url = None


def has_organizations(engine: Engine) -> bool:
    with engine.connect() as conn:
        return conn.execute(select(organizations.c.id).limit(1)).first() is not None


def ensure_sample_user(conn) -> None:
    """The "Sample data" user that owns the sample records (SEED-13). It can't sign in."""
    if conn.execute(select(users.c.id).where(users.c.id == SAMPLE_USER_ID)).first() is None:
        conn.execute(insert(users).values(SAMPLE_USER))


def ensure_delivery_stages(conn) -> None:
    """The starting delivery stage names, added by "Sample data" (REC-10), if missing."""
    ensure_sample_user(conn)
    known = set(conn.execute(select(delivery_stages.c.name_key)).scalars())
    stamp = clock.now()
    for name in STARTING_DELIVERY_STAGES:
        if stage_key(name) not in known:
            conn.execute(
                insert(delivery_stages).values(
                    name=name, name_key=stage_key(name), created_at=stamp, created_by=SAMPLE_USER_ID
                )
            )


def alembic_config(url: str | None = None):
    from alembic.config import Config

    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS))
    if url is not None:
        config.set_main_option("sqlalchemy.url", url)
    return config


def run_migrations(engine: Engine) -> None:
    """Bring the database up to the latest schema, at startup, on SQLite and Postgres.

    A SQLite file made before migrations has the MVP's tables but no version, so it's marked
    as being at the first migration rather than built again."""
    from alembic import command

    config = alembic_config()
    tables = inspect(engine).get_table_names()
    with engine.connect() as conn:
        if engine.dialect.name == "sqlite":
            # Batch migrations copy whole tables; SQLite checks foreign keys only outside them.
            conn.exec_driver_sql("PRAGMA foreign_keys=OFF")
        config.attributes["connection"] = conn
        if "organizations" in tables and "alembic_version" not in tables:
            command.stamp(config, MVP_REVISION)
        command.upgrade(config, "head")
        conn.commit()
        if engine.dialect.name == "sqlite":
            conn.exec_driver_sql("PRAGMA foreign_keys=ON")


def rebuild(engine: Engine) -> None:
    """Drop every table and make them again, marked as at the latest migration."""
    from alembic import command

    metadata.drop_all(engine)
    with engine.begin() as conn:
        conn.exec_driver_sql("DROP TABLE IF EXISTS alembic_version")
    create_all(engine)
    config = alembic_config()
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.stamp(config, "head")


def create_all(engine: Engine) -> None:
    """Tables straight from the definitions above, for unit tests. The app uses migrations."""
    metadata.create_all(engine)
    with engine.begin() as conn:
        ensure_delivery_stages(conn)


def drop_all(engine: Engine) -> None:
    metadata.drop_all(engine)
