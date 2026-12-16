import pytest

from backend.app.settings import NAMES, SettingsError, load

ALL_THREE = {
    "DATABASE_URL": "postgresql://user:pw@db.example.supabase.co:5432/postgres",
    "SUPABASE_URL": "https://example.supabase.co/",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_test",
}


@pytest.fixture
def no_env_file(tmp_path):
    return tmp_path / "missing.env"


def test_none_of_the_settings_means_local_mode(no_env_file):
    """NFR-08, decision 18"""
    assert load({}, no_env_file).mode == "local"


def test_all_three_mean_supabase(no_env_file):
    """NFR-08: Supabase's postgresql:// URL is turned into one for psycopg."""
    settings = load(ALL_THREE, no_env_file)
    assert settings.mode == "supabase"
    assert (
        settings.database_url == "postgresql+psycopg://user:pw@db.example.supabase.co:5432/postgres"
    )
    assert settings.supabase_url == "https://example.supabase.co"
    assert settings.publishable_key == "sb_publishable_test"


@pytest.mark.parametrize("left_out", [("DATABASE_URL",), ("SUPABASE_URL", "DATABASE_URL")])
def test_some_of_them_refuses_and_names_the_missing(no_env_file, left_out):
    """NFR-08"""
    environ = {k: v for k, v in ALL_THREE.items() if k not in left_out}
    with pytest.raises(SettingsError) as error:
        load(environ, no_env_file)
    for name in NAMES:
        assert (name in str(error.value)) == (name in left_out)


def test_on_render_local_mode_is_refused(no_env_file):
    """NFR-07"""
    with pytest.raises(SettingsError, match="Render"):
        load({"RENDER": "true"}, no_env_file)
    with pytest.raises(SettingsError, match="Render"):
        load({"RENDER": "true", "ACCOUNTABLE_LOCAL": "1"}, no_env_file)
    assert load({**ALL_THREE, "RENDER": "true"}, no_env_file).mode == "supabase"


def test_settings_come_from_the_env_file(tmp_path):
    """NFR-08: `.env` lines, with comments, quotes and blank lines."""
    env_file = tmp_path / ".env"
    env_file.write_text(
        "# Supabase\n\n"
        f'DATABASE_URL="{ALL_THREE["DATABASE_URL"]}"\n'
        f"export SUPABASE_URL={ALL_THREE['SUPABASE_URL']}\n"
        f"SUPABASE_PUBLISHABLE_KEY='{ALL_THREE['SUPABASE_PUBLISHABLE_KEY']}'\n"
    )
    settings = load({}, env_file)
    assert settings.mode == "supabase"
    assert settings.publishable_key == "sb_publishable_test"


def test_accountable_local_ignores_a_full_env_file(tmp_path):
    """NFR-10: the checks run in local mode whatever .env holds. A temporary file, never the
    real one."""
    env_file = tmp_path / ".env"
    env_file.write_text("\n".join(f"{k}={v}" for k, v in ALL_THREE.items()))
    assert load({"ACCOUNTABLE_LOCAL": "1"}, env_file).mode == "local"
    assert load({"ACCOUNTABLE_LOCAL": "1", **ALL_THREE}, env_file).mode == "local"


def test_the_tests_run_in_local_mode():
    """NFR-10: conftest sets ACCOUNTABLE_LOCAL before the app loads."""
    from backend.app.settings import get_settings

    assert get_settings().mode == "local"
