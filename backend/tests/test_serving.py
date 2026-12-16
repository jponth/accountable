import pytest
from fastapi.testclient import TestClient

from backend.app.main import create_app

INDEX = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def dist(tmp_path):
    """A built frontend, as `npm run build` leaves it."""
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text(INDEX)
    (tmp_path / "assets" / "app.js").write_text("console.log('hi')")
    (tmp_path / "favicon.svg").write_text("<svg/>")
    return tmp_path


@pytest.fixture
def served(dist, engine):
    return TestClient(create_app(dist))


@pytest.mark.parametrize("path", ["/", "/deals/5", "/organizations", "/pipeline"])
def test_every_page_gets_the_built_app(served, path):
    """NFR-06, AUTH-08: the page loads without a token, so the sign-in screen can show."""
    response = served.get(path)
    assert response.status_code == 200
    assert response.text == INDEX


def test_built_files_are_served(served):
    """NFR-06: scripts, styles and the favicon."""
    assert served.get("/assets/app.js").text == "console.log('hi')"
    assert served.get("/favicon.svg").text == "<svg/>"


def test_unknown_api_paths_stay_json(served):
    for path in ("/api/unknown", "/api"):
        response = served.get(path)
        assert response.status_code == 404
        assert response.headers["content-type"] == "application/json"


def test_files_outside_the_build_are_not_served(served, dist):
    (dist.parent / "secret.txt").write_text("no")
    assert served.get("/../secret.txt").text == INDEX
    assert served.get("/%2e%2e/secret.txt").text == INDEX


def test_the_api_still_needs_a_token(served):
    """AUTH-08"""
    assert served.get("/api/organizations").status_code == 401
    assert served.get("/api/health").json() == {"status": "ok"}


def test_without_a_build_the_api_works(tmp_path, engine):
    """NFR-06: `npm run dev` has no build; Vite serves the page."""
    app = TestClient(create_app(tmp_path / "missing"))
    assert app.get("/api/health").json() == {"status": "ok"}
    assert app.get("/").status_code == 404
