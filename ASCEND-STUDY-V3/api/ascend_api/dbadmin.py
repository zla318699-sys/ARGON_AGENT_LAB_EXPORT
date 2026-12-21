"""Database administration: roles, databases and migrations. Never imported by the running API.

Roles:
  ascend_migrator  owns the schema and runs migrations (no superuser, no BYPASSRLS)
  ascend_app       the API's runtime role: only the grants the migrations give it

Passwords are encrypted on the client (SCRAM-SHA-256 through libpq), so the
plaintext never reaches the server or its statement log.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Final

import psycopg
from alembic import command
from alembic.config import Config
from psycopg import sql
from sqlalchemy.engine import make_url

from ascend_api.core.db import normalize_url

API_DIR: Final = Path(__file__).resolve().parent.parent
TEST_PREFIX: Final = "ascend_test_"
TEST_MARKER: Final = "ascend:test-database"
DEV_PORT: Final = 55432
ROLE_ATTRIBUTES: Final = "LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT"
_NAME: Final = re.compile(r"^[a-z][a-z0-9_]{2,62}$")


class UnsafeDatabase(RuntimeError):
    """Raised before touching a database that is not a marked, throwaway test database."""


def connect(url: str, dbname: str | None = None) -> psycopg.Connection[Any]:
    u = make_url(url)
    return psycopg.connect(
        host=u.host or "127.0.0.1",
        port=u.port or 5432,
        user=u.username,
        password=u.password,
        dbname=dbname or u.database,
        autocommit=True,
        connect_timeout=10,
    )


def _ensure_role(conn: psycopg.Connection[Any], role: str, password: str) -> None:
    verifier = conn.pgconn.encrypt_password(password.encode(), role.encode(), b"scram-sha-256").decode()
    exists = conn.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", (role,)).fetchone()
    verb = sql.SQL("ALTER ROLE") if exists else sql.SQL("CREATE ROLE")
    conn.execute(sql.SQL("{} {} " + ROLE_ATTRIBUTES + " PASSWORD {}").format(verb, sql.Identifier(role), sql.Literal(verifier)))


def bootstrap(admin_url: str, name: str, *, migrator_password: str, app_password: str, test_marker: bool = False) -> None:
    """Create (or re-key) the two roles and a fresh database owned by the migrator. Never reuses a database."""
    if not _NAME.fullmatch(name):
        raise ValueError("database names use lowercase letters, digits and underscores")
    if test_marker and not name.startswith(TEST_PREFIX):
        raise UnsafeDatabase("test databases must start with " + TEST_PREFIX)
    ident = sql.Identifier(name)
    with connect(admin_url) as conn:
        _ensure_role(conn, "ascend_migrator", migrator_password)
        _ensure_role(conn, "ascend_app", app_password)
        if conn.execute("SELECT 1 FROM pg_database WHERE datname = %s", (name,)).fetchone():
            raise UnsafeDatabase(f"database {name} already exists; refusing to reuse it")
        conn.execute(sql.SQL("CREATE DATABASE {} OWNER ascend_migrator TEMPLATE template0 ENCODING 'UTF8'").format(ident))
        if test_marker:
            conn.execute(sql.SQL("COMMENT ON DATABASE {} IS {}").format(ident, sql.Literal(TEST_MARKER)))
        conn.execute(sql.SQL("REVOKE ALL ON DATABASE {} FROM PUBLIC").format(ident))
        conn.execute(sql.SQL("GRANT CONNECT ON DATABASE {} TO ascend_app").format(ident))
    with connect(admin_url, name) as conn:
        conn.execute("REVOKE ALL ON SCHEMA public FROM PUBLIC")
        conn.execute("ALTER SCHEMA public OWNER TO ascend_migrator")
        conn.execute("GRANT USAGE ON SCHEMA public TO ascend_app")


def assert_test_database(url: str) -> None:
    """Name prefix, port and the server-side marker must all say: throwaway test database."""
    u = make_url(url)
    if not (u.database or "").startswith(TEST_PREFIX):
        raise UnsafeDatabase("not a test database name")
    if u.port == DEV_PORT:
        raise UnsafeDatabase("refusing the development port")
    with connect(url) as conn:
        row = conn.execute(
            "SELECT current_database(), shobj_description(oid, 'pg_database') FROM pg_database WHERE datname = current_database()"
        ).fetchone()
    if row is None or row[0] != u.database or row[1] != TEST_MARKER:
        raise UnsafeDatabase("test marker missing")


def drop_test_database(admin_url: str, name: str) -> None:
    if not name.startswith(TEST_PREFIX) or not _NAME.fullmatch(name):
        raise UnsafeDatabase("only test databases can be dropped here")
    with connect(admin_url) as conn:
        conn.execute(sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(sql.Identifier(name)))


def alembic_config(url: str) -> Config:
    cfg = Config(str(API_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(API_DIR / "migrations"))
    cfg.attributes["url"] = normalize_url(url)
    return cfg


def upgrade(url: str, revision: str = "head") -> None:
    command.upgrade(alembic_config(url), revision)


def downgrade(url: str, revision: str) -> None:
    """Downgrades drop data, so they run only on marked test databases."""
    assert_test_database(url)
    command.downgrade(alembic_config(url), revision)
