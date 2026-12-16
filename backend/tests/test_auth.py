import re
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm
from sqlalchemy import select

from backend.app import auth, clock
from backend.app.db import organizations, users
from backend.app.main import app
from backend.app.routers import auth as auth_router
from backend.app.settings import Settings

from .conftest import ALEX, SAM

OPEN_PATHS = {"/api/health", "/api/auth/config", "/api/auth/local/sign-in"}
SUPABASE = Settings(
    mode="supabase",
    database_url=None,  # The tests' SQLite file stays in use
    supabase_url="https://example.supabase.co",
    publishable_key="sb_publishable_test",
)
# One EC key for the whole module: making keys is the slow part of a token test (NFR-11).
SUPABASE_KEY = ec.generate_private_key(ec.SECP256R1())
OTHER_KEY = ec.generate_private_key(ec.SECP256R1())


def record_routes() -> list[tuple[str, str]]:
    """Every /api route in the OpenAPI schema but the three that answer without a token, so a
    new route is covered without changing this test."""
    found = []
    for path, operations in app.openapi()["paths"].items():
        if path in OPEN_PATHS:
            continue
        filled = re.sub(r"\{[^}]+\}", "1", path)
        found.extend((method.upper(), filled) for method in operations)
    return found


def test_every_record_route_is_listed():
    routes = record_routes()
    assert ("GET", "/api/organizations") in routes
    assert ("POST", "/api/deals/1/move") in routes
    assert ("GET", "/api/auth/me") in routes
    assert len(routes) >= 29


def _expired() -> str:
    return auth.local_token(ALEX, lifetime=timedelta(seconds=-60))


def _wrong_key() -> str:
    claims = {"sub": ALEX.id, "email": ALEX.email, "iss": auth.LOCAL_ISSUER}
    return jwt.encode({**claims, "exp": datetime.now(UTC) + timedelta(hours=1)}, "x" * 64)


BAD_HEADERS = {
    "no token": lambda: {},
    "malformed": lambda: {"Authorization": "Bearer not-a-token"},
    "not bearer": lambda: {"Authorization": f"Basic {auth.local_token(ALEX)}"},
    "expired": lambda: {"Authorization": f"Bearer {_expired()}"},
    "wrong key": lambda: {"Authorization": f"Bearer {_wrong_key()}"},
}


@pytest.mark.parametrize("case", BAD_HEADERS)
def test_every_record_route_refuses_without_a_valid_token(anon_client, make, case):
    """AUTH-08: a 401 and no data, for every route the app has."""
    make.org(name="Secret Corp")
    headers = BAD_HEADERS[case]()
    routes = record_routes()
    assert routes
    for method, path in routes:
        response = anon_client.request(method, path, headers=headers)
        assert response.status_code == 401, (case, method, path)
        assert response.json() == {"detail": "Not signed in"}, (case, method, path)


def test_open_routes_answer_without_a_token(anon_client):
    """AUTH-08: health, the sign-in settings and local sign-in."""
    assert anon_client.get("/api/health").json() == {"status": "ok"}
    assert anon_client.get("/api/auth/config").json() == {
        "mode": "local",
        "url": None,
        "publishable_key": None,
    }
    response = anon_client.post(
        "/api/auth/local/sign-in", json={"email": "alex@example.com", "password": "local-only"}
    )
    assert response.status_code == 200


@pytest.mark.parametrize("person", [ALEX, SAM])
def test_local_sign_in_gives_a_token_for_each_test_user(anon_client, person):
    """AUTH-12"""
    response = anon_client.post(
        "/api/auth/local/sign-in", json={"email": person.email.upper(), "password": "local-only"}
    )
    body = response.json()
    assert body["user"] == {"id": person.id, "name": person.name, "email": person.email}
    me = anon_client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['token']}"})
    assert me.json()["name"] == person.name


@pytest.mark.parametrize(
    "details",
    [
        {"email": "alex@example.com", "password": "wrong"},
        {"email": "nobody@example.com", "password": "local-only"},
    ],
)
def test_wrong_details_say_so_without_saying_which(anon_client, details):
    """AUTH-03, AUTH-12"""
    response = anon_client.post("/api/auth/local/sign-in", json=details)
    assert response.status_code == 401
    assert response.json() == {"detail": "Email or password is wrong."}


def test_signed_in_client_is_alex(client):
    assert client.get("/api/auth/me").json() == {
        "id": ALEX.id,
        "name": "Alex Morgan",
        "email": "alex@example.com",
    }


def test_who_added_it_comes_from_the_token_not_the_body(client, engine):
    """AUTH-09: a created_by, updated_by or user_id in a request body is ignored."""
    response = client.post(
        "/api/organizations",
        json={"name": "Sneaky", "created_by": SAM.id, "updated_by": SAM.id, "user_id": SAM.id},
    )
    assert response.status_code == 201
    assert response.json()["created_by_name"] == "Alex Morgan"
    with engine.connect() as conn:
        row = conn.execute(select(organizations).where(organizations.c.name == "Sneaky")).first()
    assert row is not None
    assert (row.created_by, row.updated_by) == (ALEX.id, ALEX.id)


# ---------------------------------------------------------------- Supabase mode


class FakeJwks:
    """Supabase's signing keys, without the network."""

    def get_signing_key_from_jwt(self, _token: str) -> jwt.PyJWK:
        public = ECAlgorithm.to_jwk(SUPABASE_KEY.public_key(), as_dict=True)
        return jwt.PyJWK.from_dict({**public, "alg": "ES256", "kid": "test"})


@pytest.fixture
def supabase_mode(monkeypatch):
    monkeypatch.setattr(auth, "get_settings", lambda: SUPABASE)
    monkeypatch.setattr(auth_router, "get_settings", lambda: SUPABASE)
    monkeypatch.setattr(auth, "jwks_client", lambda _url: FakeJwks())


def supabase_token(sub="0b9c-uuid", email="jo@example.com", name=None, key=SUPABASE_KEY, **extra):
    claims = {
        **extra,
        "sub": sub,
        "email": email,
        "aud": "authenticated",
        "iss": "https://example.supabase.co/auth/v1",
        "exp": datetime.now(UTC) + timedelta(hours=1),
        "user_metadata": {"display_name": name} if name else {},
    }
    return jwt.encode(claims, key, algorithm="ES256", headers={"kid": "test"})


def _me(client, token):
    return client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})


def _user_row(engine, user_id):
    with engine.connect() as conn:
        return conn.execute(select(users).where(users.c.id == user_id)).mappings().first()


def test_supabase_token_gives_the_user_and_records_them(anon_client, engine, supabase_mode):
    """Decisions 15, 16, 17, REC-07: the display name, kept in users."""
    response = _me(anon_client, supabase_token(name="Jo Smith"))
    assert response.json() == {"id": "0b9c-uuid", "name": "Jo Smith", "email": "jo@example.com"}
    row = _user_row(engine, "0b9c-uuid")
    assert (row["name"], row["email"]) == ("Jo Smith", "jo@example.com")
    assert row["last_seen_at"] is not None


def test_without_a_display_name_the_email_shows(anon_client, supabase_mode):
    """Decision 16"""
    assert _me(anon_client, supabase_token()).json()["name"] == "jo@example.com"


def test_a_changed_name_is_saved_on_the_next_request(anon_client, engine, supabase_mode):
    """Decision 17"""
    _me(anon_client, supabase_token(name="Jo Smith"))
    _me(anon_client, supabase_token(name="Jo Smith-Lee"))
    assert _user_row(engine, "0b9c-uuid")["name"] == "Jo Smith-Lee"


def test_last_seen_moves_on_only_after_an_hour(anon_client, engine, supabase_mode, monkeypatch):
    """Decision 17: no write on every request."""
    _me(anon_client, supabase_token())
    first = _user_row(engine, "0b9c-uuid")["last_seen_at"]
    later = first + timedelta(minutes=30)
    monkeypatch.setattr(clock, "now", lambda: later)
    _me(anon_client, supabase_token())
    assert _user_row(engine, "0b9c-uuid")["last_seen_at"] == first
    much_later = first + timedelta(hours=2)
    monkeypatch.setattr(clock, "now", lambda: much_later)
    _me(anon_client, supabase_token())
    assert _user_row(engine, "0b9c-uuid")["last_seen_at"] == much_later


@pytest.mark.parametrize(
    "token",
    [
        lambda: supabase_token(key=OTHER_KEY),
        lambda: auth.local_token(ALEX),
        lambda: jwt.encode(
            {"sub": "x", "aud": "authenticated", "exp": datetime.now(UTC) - timedelta(hours=1)},
            SUPABASE_KEY,
            algorithm="ES256",
        ),
    ],
    ids=["other key", "local token", "expired"],
)
def test_supabase_mode_refuses_other_tokens(anon_client, supabase_mode, token):
    """AUTH-08: a local token is no good against Supabase."""
    assert _me(anon_client, token()).status_code == 401


def test_supabase_mode_has_no_local_sign_in(anon_client, supabase_mode):
    """AUTH-08, AUTH-12: local sign-in exists in local mode only."""
    response = anon_client.post(
        "/api/auth/local/sign-in", json={"email": "alex@example.com", "password": "local-only"}
    )
    assert response.status_code == 404
    assert anon_client.get("/api/auth/config").json() == {
        "mode": "supabase",
        "url": "https://example.supabase.co",
        "publishable_key": "sb_publishable_test",
    }


def test_supabase_mode_refuses_an_anonymous_session(anon_client, supabase_mode):
    """AUTH-14: anyone can start an anonymous Supabase session with the public key."""
    assert _me(anon_client, supabase_token(is_anonymous=True)).status_code == 401
    assert _me(anon_client, supabase_token(is_anonymous=False)).status_code == 200


class UnreachableJwks:
    def get_signing_key_from_jwt(self, _token: str) -> jwt.PyJWK:
        raise jwt.PyJWKClientConnectionError("timed out")

    def get_jwk_set(self):
        raise jwt.PyJWKClientConnectionError("timed out")


def test_unreachable_signing_keys_are_a_503_not_a_401(anon_client, supabase_mode, monkeypatch):
    """AUTH-15: the token may be fine, so the browser mustn't sign the person out."""
    monkeypatch.setattr(auth, "jwks_client", lambda _url: UnreachableJwks())
    response = _me(anon_client, supabase_token())
    assert response.status_code == 503
    assert "Try again" in response.json()["detail"]


def test_signing_keys_are_fetched_at_startup(supabase_mode, monkeypatch):
    """AUTH-15: the first request after a start doesn't wait on Supabase."""
    fetched = []

    class Jwks:
        def get_jwk_set(self):
            fetched.append(True)

    monkeypatch.setattr(auth, "jwks_client", lambda _url: Jwks())
    auth.warm_signing_keys()
    assert fetched == [True]


def test_startup_survives_unreachable_signing_keys(supabase_mode, monkeypatch, caplog):
    monkeypatch.setattr(auth, "jwks_client", lambda _url: UnreachableJwks())
    auth.warm_signing_keys()
    assert "signing keys" in caplog.text


def test_local_mode_fetches_no_signing_keys(monkeypatch):
    monkeypatch.setattr(auth, "jwks_client", lambda _url: pytest.fail("fetched keys"))
    auth.warm_signing_keys()
