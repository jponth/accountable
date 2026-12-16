"""Who is signed in (decisions 15, 17, 18).

`current_user` checks the bearer token on every API request and returns the user it names. In
Supabase mode the token is Supabase's, checked against the project's public signing keys. In
local mode it's one the backend signed itself for a built-in test user (AUTH-12)."""

import hmac
import logging
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from functools import cache
from typing import Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import insert, select, update
from sqlalchemy.exc import IntegrityError

from . import clock, db
from .db import users
from .settings import get_settings

LOCAL_PASSWORD = "local-only"  # Not a secret: the shared password of local mode's test users.
LOCAL_ISSUER = "accountable-local"
LOCAL_TOKEN_LIFETIME = timedelta(days=30)
SUPABASE_ALGORITHMS = ["ES256", "RS256"]
LAST_SEEN_EVERY = timedelta(hours=1)
WRONG_DETAILS = "Email or password is wrong."
JWKS_TIMEOUT_SECONDS = 10

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class User:
    id: str
    name: str
    email: str


LOCAL_USERS = {
    user.email: user
    for user in (
        User(id="local-alex", name="Alex Morgan", email="alex@example.com"),
        User(id="local-sam", name="Sam Patel", email="sam@example.com"),
    )
}


class NotSignedIn(HTTPException):
    def __init__(self) -> None:
        super().__init__(
            status.HTTP_401_UNAUTHORIZED,
            detail="Not signed in",
            headers={"WWW-Authenticate": "Bearer"},
        )


class SignInUnavailable(HTTPException):
    """Supabase's signing keys couldn't be fetched, so no token can be checked. The token may
    be fine: a 503, not a 401, so the browser keeps its session and tries again."""

    def __init__(self) -> None:
        super().__init__(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Can't check who is signed in right now. Try again in a moment.",
        )


# ---------------------------------------------------------------- local mode


def local_key() -> str:
    """The key local tokens are signed with, kept beside the database file (git-ignored) so a
    restart doesn't sign everyone out. Made on first use."""
    path = db.db_path().parent / "local-auth.key"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(secrets.token_hex(32), encoding="utf-8")
    return path.read_text(encoding="utf-8").strip()


def local_token(user: User, lifetime: timedelta = LOCAL_TOKEN_LIFETIME) -> str:
    claims = {
        "sub": user.id,
        "email": user.email,
        "user_metadata": {"display_name": user.name},
        "iss": LOCAL_ISSUER,
        "exp": datetime.now(UTC) + lifetime,
    }
    return jwt.encode(claims, local_key(), algorithm="HS256")


def local_sign_in(email: str, password: str) -> User | None:
    """The test user with these details, or None. Never says which one was wrong (AUTH-03)."""
    user = LOCAL_USERS.get(email.strip().lower())
    if user is None or not hmac.compare_digest(password.encode(), LOCAL_PASSWORD.encode()):
        return None
    return user


# ---------------------------------------------------------------- checking a token


@cache
def jwks_client(supabase_url: str) -> jwt.PyJWKClient:
    """Supabase's public signing keys, fetched once and cached, so a request costs no call."""
    return jwt.PyJWKClient(
        f"{supabase_url}/auth/v1/.well-known/jwks.json",
        lifespan=3600,
        timeout=JWKS_TIMEOUT_SECONDS,
    )


def warm_signing_keys() -> None:
    """At startup in Supabase mode, fetch the signing keys before the first request needs
    them. A failure is only logged: the first request tries again."""
    settings = get_settings()
    if settings.mode != "supabase" or settings.supabase_url is None:
        return
    try:
        jwks_client(settings.supabase_url).get_jwk_set()
    except jwt.PyJWKClientError as error:
        logger.warning("Couldn't fetch Supabase's signing keys at startup: %s", error)


def _claims(token: str) -> dict[str, Any]:
    settings = get_settings()
    if settings.mode == "local":
        return jwt.decode(token, local_key(), algorithms=["HS256"], issuer=LOCAL_ISSUER)
    assert settings.supabase_url is not None
    key = jwks_client(settings.supabase_url).get_signing_key_from_jwt(token)
    return jwt.decode(
        token,
        key,
        algorithms=SUPABASE_ALGORITHMS,
        audience="authenticated",
        issuer=f"{settings.supabase_url}/auth/v1",
    )


def user_from_claims(claims: dict[str, Any]) -> User:
    """Decision 16: the display name, or the email when there isn't one."""
    email = str(claims.get("email") or "")
    metadata = claims.get("user_metadata") or {}
    name = str(metadata.get("display_name") or "").strip() or email
    return User(id=str(claims["sub"]), name=name, email=email)


def check_token(token: str) -> User:
    try:
        claims = _claims(token)
    except jwt.PyJWKClientConnectionError as error:
        raise SignInUnavailable() from error
    except (jwt.PyJWTError, KeyError, ValueError) as error:
        raise NotSignedIn() from error
    if not claims.get("sub"):
        raise NotSignedIn()
    if claims.get("is_anonymous"):
        # AUTH-14: an anonymous Supabase session isn't a team member
        raise NotSignedIn()
    return user_from_claims(claims)


# ---------------------------------------------------------------- the users table


def record_user(user: User) -> None:
    """Decision 17: keep the app's own copy of who signed in. Writes only when the name or
    email changed, or to move last_seen_at on after an hour."""
    try:
        with db.get_engine().begin() as conn:
            _save_user(conn, user, clock.now())
    except IntegrityError:
        pass  # Another request recorded them at the same moment


def _save_user(conn, user: User, now: datetime) -> None:
    row = conn.execute(select(users).where(users.c.id == user.id)).mappings().first()
    if row is None:
        conn.execute(insert(users).values(**_fields(user), last_seen_at=now))
        return
    stale = row["last_seen_at"] is None or now - row["last_seen_at"] >= LAST_SEEN_EVERY
    if stale or (row["name"], row["email"]) != (user.name, user.email):
        conn.execute(
            update(users).where(users.c.id == user.id).values(**_fields(user), last_seen_at=now)
        )


def _fields(user: User) -> dict[str, str]:
    return {"id": user.id, "name": user.name, "email": user.email}


_bearer = HTTPBearer(auto_error=False, description="A Supabase token, or a local-mode one")


def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> User:
    """AUTH-08, AUTH-09: the signed-in user, taken only from the checked token."""
    if credentials is None:
        raise NotSignedIn()
    user = check_token(credentials.credentials)
    record_user(user)
    return user
