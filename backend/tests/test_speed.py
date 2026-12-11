import time

import pytest

from backend.app import seed


@pytest.fixture
def seeded_client(client, engine):
    seed.reset(engine)
    return client


def test_every_get_is_fast(seeded_client):
    """NFR-02: every GET answers in under 200 ms on the seeded database."""
    c = seeded_client
    org = c.get("/api/organizations").json()[0]["id"]
    contact = c.get("/api/contacts").json()[0]["id"]
    deal = c.get("/api/deals").json()[0]["id"]
    paths = [
        "/api/organizations",
        "/api/organizations?include_inactive=true",
        f"/api/organizations/{org}",
        f"/api/organizations/{org}/deactivate-preview",
        "/api/contacts",
        "/api/contacts?status=lead",
        f"/api/contacts/{contact}",
        "/api/deals",
        f"/api/deals/{deal}",
        "/api/activities",
        f"/api/activities?deal_id={deal}",
        "/api/dashboard",
        "/api/followups",
        "/api/search?q=an",
    ]
    for path in paths:
        start = time.perf_counter()
        response = c.get(path)
        elapsed = time.perf_counter() - start
        assert response.status_code == 200, path
        assert elapsed < 0.2, f"{path} took {elapsed * 1000:.0f} ms"
