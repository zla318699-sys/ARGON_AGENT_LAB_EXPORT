from pathlib import Path

import psycopg
import pytest
from alembic import command
from alembic.config import Config

from dbutil import admin_url, throwaway_database, to_sqlalchemy_url

API_ROOT = Path(__file__).resolve().parents[1]


def _database_exists(name: str) -> bool:
    with psycopg.connect(admin_url()) as conn:
        return conn.execute("select 1 from pg_database where datname = %s", (name,)).fetchone() is not None


def test_postgres_is_17_or_newer() -> None:
    with psycopg.connect(admin_url()) as conn:
        row = conn.execute("show server_version_num").fetchone()
    assert row is not None
    assert int(row[0]) >= 170000


def test_alembic_upgrade_head_on_throwaway_db(monkeypatch: pytest.MonkeyPatch) -> None:
    with throwaway_database() as url:
        monkeypatch.setenv("ASCEND_MIGRATION_DATABASE_URL", to_sqlalchemy_url(url))
        command.upgrade(Config(str(API_ROOT / "alembic.ini")), "head")
        with psycopg.connect(url) as conn:
            tables = conn.execute("select to_regclass('public.alembic_version')").fetchone()
        assert tables is not None
        assert tables[0] == "alembic_version"


def test_throwaway_database_is_dropped() -> None:
    with throwaway_database() as url:
        name = psycopg.conninfo.conninfo_to_dict(url)["dbname"]
        assert isinstance(name, str)
        assert _database_exists(name)
    assert not _database_exists(name)


def test_throwaway_database_is_dropped_when_the_test_body_fails() -> None:
    name = ""
    with pytest.raises(RuntimeError, match="boom"), throwaway_database() as url:
        found = psycopg.conninfo.conninfo_to_dict(url)["dbname"]
        assert isinstance(found, str)
        name = found
        raise RuntimeError("boom")
    assert name
    assert not _database_exists(name)


def test_missing_admin_url_message_says_what_to_set(tmp_path: Path) -> None:
    with pytest.raises(RuntimeError) as error:
        admin_url(env={}, env_file=tmp_path / "missing.env")
    assert "ASCEND_TEST_ADMIN_URL" in str(error.value)
    assert "docker compose up -d --wait" in str(error.value)


def test_admin_url_falls_back_to_the_env_file(tmp_path: Path) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text("# comment\nASCEND_TEST_ADMIN_URL=postgresql://u:p@127.0.0.1:1/x\n", encoding="utf-8")
    assert admin_url(env={}, env_file=env_file) == "postgresql://u:p@127.0.0.1:1/x"


def test_to_sqlalchemy_url_uses_psycopg_driver() -> None:
    assert to_sqlalchemy_url("postgresql://u:p@h:5/db") == "postgresql+psycopg://u:p@h:5/db"


def test_unreachable_postgres_says_where_and_how_to_start_it(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ASCEND_TEST_ADMIN_URL", "postgresql://postgres:pw-SENTINEL-9@127.0.0.1:9/postgres")
    with pytest.raises(RuntimeError) as excinfo, throwaway_database():
        pass
    message = str(excinfo.value)
    assert "127.0.0.1:9" in message
    assert "docker compose up -d --wait" in message
    assert "pw-SENTINEL-9" not in message
