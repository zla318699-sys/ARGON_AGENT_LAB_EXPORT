"""Test-only database helpers: the admin connection URL and throwaway databases.

Tests never touch a real or shared database: each one that needs a schema gets a fresh
``ascend_test_<hex>`` database that is always dropped, even when the test fails.
"""

from __future__ import annotations

import os
import uuid
from collections.abc import Iterator, Mapping
from contextlib import contextmanager
from pathlib import Path

import psycopg
from psycopg import sql
from psycopg.rows import TupleRow
from sqlalchemy.engine import make_url

ADMIN_URL_VARIABLE = "ASCEND_TEST_ADMIN_URL"
DEFAULT_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


def _read_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if line and not line.startswith("#") and "=" in line:
            key, _, value = line.partition("=")
            values[key.strip()] = value.strip()
    return values


def admin_url(env: Mapping[str, str] | None = None, env_file: Path = DEFAULT_ENV_FILE) -> str:
    """The libpq URL of the local Postgres superuser, from the environment or ascend-v3/.env."""
    source = os.environ if env is None else env
    value = source.get(ADMIN_URL_VARIABLE) or _read_env_file(env_file).get(ADMIN_URL_VARIABLE)
    if not value:
        raise RuntimeError(
            f"{ADMIN_URL_VARIABLE} is not set. Copy ascend-v3/.env.example to ascend-v3/.env, fill it in, "
            "then start Postgres from ascend-v3 with: docker compose up -d --wait"
        )
    return value


def to_sqlalchemy_url(url: str) -> str:
    return make_url(url).set(drivername="postgresql+psycopg").render_as_string(hide_password=False)


@contextmanager
def throwaway_database() -> Iterator[str]:
    """Create ``ascend_test_<hex>``, yield its libpq URL, and always drop it afterwards."""
    admin = admin_url()
    name = f"ascend_test_{uuid.uuid4().hex[:12]}"
    with _admin_connection(admin) as conn:
        conn.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    try:
        yield make_url(admin).set(database=name).render_as_string(hide_password=False)
    finally:
        with _admin_connection(admin) as conn:
            conn.execute(sql.SQL("drop database if exists {} with (force)").format(sql.Identifier(name)))


def _admin_connection(admin: str) -> psycopg.Connection[TupleRow]:
    """Connect as the admin role; on failure say where and how to start Postgres, never echoing the password."""
    try:
        return psycopg.connect(admin, autocommit=True, connect_timeout=10)
    except psycopg.OperationalError as error:
        url = make_url(admin)
        reason = str(error).strip().splitlines()[0] if str(error).strip() else type(error).__name__
        raise RuntimeError(
            f"Cannot connect to Postgres at {url.host}:{url.port} ({reason}). "
            "If it is not running, start it from ascend-v3 with: docker compose up -d --wait"
        ) from error
