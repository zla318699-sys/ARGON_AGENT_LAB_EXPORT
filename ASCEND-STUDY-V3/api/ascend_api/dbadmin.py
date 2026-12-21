"""Database administration: roles, databases and migrations. Never imported by the running API.

Roles:
  ascend_migrator  owns the schema and runs migrations (no superuser, no BYPASSRLS)
  ascend_app       the API's runtime role: only the grants the migrations give it

Passwords are encrypted on the client (SCRAM-SHA-256 through libpq), so the
plaintext never reaches the server or its statement log.

Test safety: test bootstraps run only on a server started with
`-c ascend.test_cluster=on` (docker-compose.test.yml). The check runs before any
role is created or re-keyed, so a URL that points at a real cluster changes nothing.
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
CLUSTER_MARKER: Final = "ascend.test_cluster"
RUNTIME_ROLES: Final = ("ascend_migrator", "ascend_app")
DEV_PORT: Final = 55432
ROLE_ATTRIBUTES: Final = "LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT"
_NAME: Final = re.compile(r"^[a-z][a-z0-9_]{2,62}$")


class UnsafeDatabase(RuntimeError):
    """Raised before touching a database that is not a marked, throwaway test database."""


def connect(url: str, dbname: str | None = None) -> psycopg.Connection[Any]:
    """libpq options in the URL query (sslmode, sslrootcert, ...) are kept; the password only travels as SCRAM."""
    u = make_url(url)
    options: dict[str, Any] = {key: value if isinstance(value, str) else value[-1] for key, value in u.query.items()}
    options["require_auth"] = "scram-sha-256"
    return psycopg.connect(
        host=u.host or "127.0.0.1",
        port=u.port or 5432,
        user=u.username,
        password=u.password,
        dbname=dbname or u.database,
        autocommit=True,
        connect_timeout=10,
        **options,
    )


def _ensure_role(conn: psycopg.Connection[Any], role: str, password: str) -> None:
    verifier = conn.pgconn.encrypt_password(password.encode(), role.encode(), b"scram-sha-256").decode()
    exists = conn.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", (role,)).fetchone()
    verb = sql.SQL("ALTER ROLE") if exists else sql.SQL("CREATE ROLE")
    conn.execute(sql.SQL("{} {} " + ROLE_ATTRIBUTES + " PASSWORD {}").format(verb, sql.Identifier(role), sql.Literal(verifier)))


def assert_test_cluster(admin_url: str, marker: str = CLUSTER_MARKER) -> None:
    """The server itself must say it is the throwaway test cluster; only its start command can set the marker."""
    if make_url(admin_url).port == DEV_PORT:
        raise UnsafeDatabase("refusing the development port")
    with connect(admin_url) as conn:
        row = conn.execute("SELECT current_setting(%s, true)", (marker,)).fetchone()
    if row is None or row[0] != "on":
        raise UnsafeDatabase(f"the server does not carry the {marker} marker")


def _refuse_role_memberships(conn: psycopg.Connection[Any]) -> None:
    """ALTER ROLE keeps memberships, and one such as pg_read_all_data would bypass every grant the migrations give."""
    rows = conn.execute(
        "SELECT r.rolname, g.rolname FROM pg_auth_members m"
        " JOIN pg_roles r ON r.oid = m.member JOIN pg_roles g ON g.oid = m.roleid"
        " WHERE r.rolname = ANY(%s) ORDER BY 1, 2",
        (list(RUNTIME_ROLES),),
    ).fetchall()
    if rows:
        held = ", ".join(f"{member} in {group}" for member, group in rows)
        raise UnsafeDatabase(f"runtime roles must not belong to other roles ({held}); revoke them first")


def bootstrap(admin_url: str, name: str, *, migrator_password: str, app_password: str, test_marker: bool = False) -> None:
    """Create (or re-key) the two roles and a fresh database owned by the migrator. Never reuses a database.

    With test_marker the server must carry the test-cluster marker; that is checked before any role is touched.
    """
    if not _NAME.fullmatch(name):
        raise ValueError("database names use lowercase letters, digits and underscores")
    if test_marker and not name.startswith(TEST_PREFIX):
        raise UnsafeDatabase("test databases must start with " + TEST_PREFIX)
    if test_marker:
        assert_test_cluster(admin_url)
    ident = sql.Identifier(name)
    with connect(admin_url) as conn:
        _refuse_role_memberships(conn)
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
    """Name prefix, port, the server's test-cluster marker and the database comment must all say: throwaway test database."""
    u = make_url(url)
    if not (u.database or "").startswith(TEST_PREFIX):
        raise UnsafeDatabase("not a test database name")
    if u.port == DEV_PORT:
        raise UnsafeDatabase("refusing the development port")
    with connect(url) as conn:
        row = conn.execute(
            "SELECT current_database(), shobj_description(oid, 'pg_database'), current_setting(%s, true)"
            " FROM pg_database WHERE datname = current_database()",
            (CLUSTER_MARKER,),
        ).fetchone()
    if row is None or row[2] != "on":
        raise UnsafeDatabase(f"the server does not carry the {CLUSTER_MARKER} marker")
    if row[0] != u.database or row[1] != TEST_MARKER:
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
