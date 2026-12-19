import os
import uuid

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

from ascend_api.config import Settings
from ascend_api.db import make_session_factory
from ascend_api.main import create_app
from ascend_api.seed import seed_demo

ADMIN_URL = os.environ.get("ASCEND_TEST_ADMIN_URL", "postgresql+psycopg://postgres:postgres@127.0.0.1:5432/postgres")
OWNER = ("ascend_owner", os.environ.get("ASCEND_TEST_OWNER_PASSWORD", "ascend_owner_dev"))
APP = ("ascend_app", os.environ.get("ASCEND_TEST_APP_PASSWORD", "ascend_app_dev"))
DEMO_PASSWORD = "test-only-password"
HERE = os.path.dirname(os.path.dirname(__file__))


def _url(role: tuple[str, str], database: str) -> str:
    base = make_url(ADMIN_URL)
    return base.set(username=role[0], password=role[1], database=database).render_as_string(hide_password=False)


@pytest.fixture(scope="session")
def database():
    name = f"ascend_test_{uuid.uuid4().hex[:8]}"
    admin = create_engine(ADMIN_URL, isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        conn.execute(text(f'CREATE DATABASE "{name}" OWNER ascend_owner'))
        conn.execute(text(f'REVOKE ALL ON DATABASE "{name}" FROM PUBLIC'))
        conn.execute(text(f'GRANT CONNECT ON DATABASE "{name}" TO ascend_app'))
    owner_url = _url(OWNER, name)
    cfg = Config(os.path.join(HERE, "alembic.ini"))
    cfg.set_main_option("script_location", os.path.join(HERE, "migrations"))
    cfg.set_main_option("sqlalchemy.url", owner_url.replace("%", "%%"))
    command.upgrade(cfg, "head")
    owner_engine = create_engine(owner_url)
    seed_demo(owner_engine, DEMO_PASSWORD)
    app_engine = create_engine(_url(APP, name))
    yield {"owner": owner_engine, "app": app_engine, "alembic": cfg}
    app_engine.dispose()
    owner_engine.dispose()
    with admin.connect() as conn:
        conn.execute(text(f'DROP DATABASE "{name}" WITH (FORCE)'))
    admin.dispose()


@pytest.fixture
def client(database):
    settings = Settings(cookie_secure=True, allowed_origins=["https://testserver"])
    app = create_app(settings, make_session_factory(database["app"]))
    with TestClient(app, base_url="https://testserver") as c:
        yield c


def csrf(client: TestClient) -> dict:
    token = client.get("/api/auth/csrf").json()["csrfToken"]
    return {"x-csrf-token": token}


def sign_in(client: TestClient, email: str, password: str = DEMO_PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password}, headers=csrf(client))
