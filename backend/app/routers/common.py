"""Small helpers the routers share."""

from collections.abc import Iterator

from sqlalchemy import Connection, Select

from .. import db, rules


def read() -> Iterator[Connection]:
    """A connection for reads (FastAPI dependency)."""
    with db.get_engine().connect() as conn:
        yield conn


def one(conn: Connection, query: Select, label: str) -> dict:
    row = conn.execute(query).mappings().first()
    if row is None:
        raise rules.NotFound(label)
    return dict(row)


def many(conn: Connection, query: Select) -> list[dict]:
    return [dict(r) for r in conn.execute(query).mappings()]
