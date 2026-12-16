"""Which mode the app runs in, and the settings that go with it (NFR-07, NFR-08, NFR-10).

The three Supabase settings come from the environment or from `.env` at the repo root. With
all three the app uses Supabase; with none it runs in local mode (decision 18); with some it
refuses to start. `ACCOUNTABLE_LOCAL=1` forces local mode and ignores them, which is how the
checks and tests stay away from Supabase whatever `.env` holds."""

import os
from collections.abc import Mapping
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Literal

REPO_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = REPO_ROOT / ".env"
NAMES = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")

Mode = Literal["local", "supabase"]


class SettingsError(Exception):
    pass


@dataclass(frozen=True)
class Settings:
    mode: Mode
    database_url: str | None = None
    supabase_url: str | None = None
    publishable_key: str | None = None


def read_env_file(path: Path) -> dict[str, str]:
    """`KEY=value` lines. Blank lines and `#` comments are skipped, and quotes are dropped."""
    if not path.is_file():
        return {}
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.removeprefix("export ").partition("=")
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        values[key.strip()] = value
    return values


def postgres_url(url: str) -> str:
    """Supabase gives `postgresql://`; SQLAlchemy needs to be told to use psycopg 3."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


def load(environ: Mapping[str, str] | None = None, env_file: Path = ENV_FILE) -> Settings:
    environ = os.environ if environ is None else environ
    on_render = bool(environ.get("RENDER"))
    if environ.get("ACCOUNTABLE_LOCAL") == "1":
        if on_render:
            raise SettingsError("Local mode isn't allowed on Render. Unset ACCOUNTABLE_LOCAL.")
        return Settings(mode="local")

    found = {**read_env_file(env_file), **environ}
    present = {name: found[name].strip() for name in NAMES if found.get(name, "").strip()}
    missing = [name for name in NAMES if name not in present]
    if not present and not on_render:
        return Settings(mode="local")
    if missing:
        rule = "On Render all three are needed" if on_render else "Set all three or none"
        raise SettingsError(f"Supabase settings: {rule}. Missing: {', '.join(missing)}")
    return Settings(
        mode="supabase",
        database_url=postgres_url(present["DATABASE_URL"]),
        supabase_url=present["SUPABASE_URL"].rstrip("/"),
        publishable_key=present["SUPABASE_PUBLISHABLE_KEY"],
    )


@cache
def get_settings() -> Settings:
    return load()


def reset_settings() -> None:
    get_settings.cache_clear()
