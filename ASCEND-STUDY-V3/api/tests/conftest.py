"""Test infrastructure: a throwaway, marked PostgreSQL 17 database per test run.

Opt-in only: ASCEND_TEST_ADMIN_URL must point at the test cluster
(docker-compose.test.yml). The suite never falls back to the development
database, refuses the development port, and checks the test marker before
running migrations.
"""

from __future__ import annotations

import hashlib
import os
import secrets
import tempfile
import uuid
from collections.abc import Iterator
from dataclasses import dataclass, field
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine, make_url

from ascend_api import admin, dbadmin
from ascend_api.core.config import Settings
from ascend_api.core.security import Passwords
from ascend_api.main import create_app

DEV_PORT = 55432
ORIGIN = "https://testserver"
TEST_PASSWORD = "correct-horse-battery-staple"
# What an administrator hands a new member. Made at run time so no password-like literal sits in the
# tests for a secret scanner to flag, and so no test can rely on one fixed value.
TEMPORARY_PASSWORD = f"temporary-{secrets.token_hex(6)}"


def pytest_sessionstart(session: pytest.Session) -> None:
    url = os.environ.get("ASCEND_TEST_ADMIN_URL")
    if not url:
        pytest.exit("ASCEND_TEST_ADMIN_URL is not set. Start docker-compose.test.yml and export it.", returncode=2)
    if make_url(url).port == DEV_PORT:
        pytest.exit("ASCEND_TEST_ADMIN_URL points at the development port; refusing.", returncode=2)


@dataclass
class TestDatabase:
    __test__ = False  # a fixture value, not a test class

    name: str
    # URLs carry passwords: kept out of repr, so a failing assertion never prints them.
    admin_url: str = field(repr=False)
    migrator_url: str = field(repr=False)
    app_url: str = field(repr=False)
    migrator: Engine = field(repr=False)
    app: Engine = field(repr=False)


@pytest.fixture(scope="session")
def database() -> Iterator[TestDatabase]:
    admin_url = os.environ["ASCEND_TEST_ADMIN_URL"]
    name = f"ascend_test_{secrets.token_hex(4)}"
    migrator_pw = secrets.token_urlsafe(18)
    app_pw = secrets.token_urlsafe(18)
    dbadmin.bootstrap(admin_url, name, migrator_password=migrator_pw, app_password=app_pw, test_marker=True)
    base = make_url(admin_url).set(drivername="postgresql+psycopg", database=name)
    migrator_url = base.set(username="ascend_migrator", password=migrator_pw).render_as_string(hide_password=False)
    app_url = base.set(username="ascend_app", password=app_pw).render_as_string(hide_password=False)
    dbadmin.assert_test_database(migrator_url)
    dbadmin.upgrade(migrator_url)
    migrator = create_engine(migrator_url, pool_size=2)
    app_engine = create_engine(app_url, pool_size=2)
    try:
        yield TestDatabase(name, admin_url, migrator_url, app_url, migrator, app_engine)
    finally:
        migrator.dispose()
        app_engine.dispose()
        dbadmin.drop_test_database(admin_url, name)


def make_settings(database: TestDatabase, **overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "env": "test",
        "database_url": database.app_url,
        "migration_database_url": database.migrator_url,
        "allowed_origins": [ORIGIN],
        "cookie_secure": True,
        "argon2_profile": "test",
        "upload_dir": tempfile.mkdtemp(prefix="ascend-uploads-"),
        # Every test client shares the peer "testclient": per-network buckets would add up across the whole
        # suite, so they are lifted here (tests/test_rate_limit.py sets them); keys are isolated per app.
        "login_network_limit": 100_000,
        "login_network_failure_limit": 100_000,
        "rate_limit_namespace": secrets.token_hex(4),
    }
    values.update(overrides)
    return Settings(**values)


PRODUCTION_HOST = "study.example.org"


def production_settings(database: TestDatabase, **overrides: Any) -> Settings:
    """A complete production configuration (production refuses anything less)."""
    values: dict[str, Any] = {
        "env": "production",
        "allowed_origins": [f"https://{PRODUCTION_HOST}"],
        "allowed_hosts": [PRODUCTION_HOST],
        "argon2_profile": "production",
        "fingerprint_key": "f" * 64,
    }
    values.update(overrides)
    return make_settings(database, **values)


@pytest.fixture(scope="session")
def settings(database: TestDatabase) -> Settings:
    return make_settings(database)


@pytest.fixture(scope="session")
def app(settings: Settings) -> Any:
    return create_app(settings)


class Api:
    """Browser-like client: keeps cookies, sends Origin and the CSRF header on unsafe calls."""

    def __init__(self, app: Any, origin: str = ORIGIN, peer: str = "testclient") -> None:
        self.client = TestClient(app, base_url="https://testserver", client=(peer, 50000))
        self.origin = origin
        self.settings: Settings = app.state.settings

    def csrf(self) -> str:
        token = self.client.cookies.get(self.settings.csrf_cookie_name)
        if token:
            return token
        self.client.get("/api/v1/auth/csrf")
        token = self.client.cookies.get(self.settings.csrf_cookie_name)
        assert token
        return token

    def headers(self, extra: dict[str, str] | None = None) -> dict[str, str]:
        headers = {"Origin": self.origin, "X-CSRF-Token": self.csrf()}
        headers.update(extra or {})
        return headers

    def get(self, url: str, **kwargs: Any) -> Any:
        return self.client.get(url, **kwargs)

    def send(self, method: str, url: str, json: Any = None, headers: dict[str, str] | None = None, **kw: Any) -> Any:
        return self.client.request(method, url, json=json, headers=self.headers(headers), **kw)

    def post(self, url: str, json: Any = None, **kw: Any) -> Any:
        return self.send("POST", url, json, **kw)

    def put(self, url: str, json: Any = None, **kw: Any) -> Any:
        return self.send("PUT", url, json, **kw)

    def patch(self, url: str, json: Any = None, **kw: Any) -> Any:
        return self.send("PATCH", url, json, **kw)

    def delete(self, url: str, **kw: Any) -> Any:
        return self.send("DELETE", url, None, **kw)

    def login(self, email: str, password: str = TEST_PASSWORD, tenant_id: uuid.UUID | None = None) -> Any:
        response = self.post("/api/v1/auth/login", {"email": email, "password": password})
        if tenant_id is not None and response.status_code == 200:
            response = self.post("/api/v1/auth/tenant", {"tenant_id": str(tenant_id)})
        return response

    @property
    def session_cookie(self) -> str | None:
        return self.client.cookies.get(self.settings.session_cookie_name)


@dataclass
class Member:
    email: str
    user_id: uuid.UUID
    role: str


@dataclass
class TenantWorld:
    tenant_id: uuid.UUID
    slug: str
    members: dict[str, Member] = field(default_factory=dict)


@dataclass
class World:
    a: TenantWorld
    b: TenantWorld


ROLES = ("owner", "institution_admin", "teacher", "student")


def build_world(database: TestDatabase, passwords: Passwords) -> World:
    suffix = secrets.token_hex(3)
    hashed = passwords.hash(TEST_PASSWORD)
    tenants = []
    for label in ("a", "b"):
        slug = f"t-{label}-{suffix}"
        tenant_id = admin.create_tenant(database.migrator, name=f"Tenant {label.upper()} {suffix}", slug=slug)
        world = TenantWorld(tenant_id=tenant_id, slug=slug)
        for role in ROLES:
            email = f"{role}.{label}.{suffix}@example.test"
            user_id = admin.create_user(database.migrator, email=email, display_name=f"{role} {label}", password_hash=hashed)
            admin.add_membership(database.migrator, tenant_id=tenant_id, user_id=user_id, role=role)
            world.members[role] = Member(email=email, user_id=user_id, role=role)
        tenants.append(world)
    return World(a=tenants[0], b=tenants[1])


@pytest.fixture(scope="session")
def passwords() -> Passwords:
    return Passwords("test")


@pytest.fixture()
def world(database: TestDatabase, passwords: Passwords) -> World:
    return build_world(database, passwords)


@pytest.fixture(scope="module")
def module_world(database: TestDatabase, passwords: Passwords) -> World:
    return build_world(database, passwords)


@pytest.fixture()
def api(app: Any) -> Api:
    return Api(app)


def session_for(database: TestDatabase, user_id: uuid.UUID, tenant_id: uuid.UUID | None = None) -> bytes:
    """Create a live session row for the user (and tenant) through the migrator; return its token hash.

    The database context of the application role comes only from a session like this (SEC-004),
    so tests that act as the app at the SQL level need one.
    """
    token_hash = hashlib.sha256(secrets.token_bytes(32)).digest()
    with database.migrator.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO public.sessions (token_hash, user_id, tenant_id, auth_version, membership_version, "
                "idle_expires_at, absolute_expires_at) "
                "SELECT :h, u.id, CAST(:t AS uuid), u.auth_version, m.version, "
                "now() + interval '1 hour', now() + interval '1 day' "
                "FROM public.users u "
                "LEFT JOIN public.tenant_memberships m ON m.user_id = u.id AND m.tenant_id = CAST(:t AS uuid) "
                "WHERE u.id = :u"
            ),
            {"h": token_hash, "u": user_id, "t": str(tenant_id) if tenant_id else None},
        )
    return token_hash


def as_session(database: TestDatabase, token_hash: bytes | None) -> Any:
    """A raw connection as the application role whose transaction carries this session (or none)."""
    conn = database.app.connect()
    conn.begin()
    conn.execute(text("SELECT set_config('app.session', :s, true)"), {"s": token_hash.hex() if token_hash else ""})
    return conn


def as_app(database: TestDatabase, tenant_id: uuid.UUID | None, user_id: uuid.UUID | None) -> Any:
    """A raw connection as the application role, signed in as the user in the tenant through a real session."""
    return as_session(database, session_for(database, user_id, tenant_id) if user_id else None)
