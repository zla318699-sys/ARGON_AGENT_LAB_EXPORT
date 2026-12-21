"""Sign-in rate limiting with a store shared by every API process."""

from __future__ import annotations

from ascend_api.main import create_app
from tests.conftest import Api, TestDatabase, World, make_settings


def test_per_email_limit_returns_429_with_retry_after(database: TestDatabase, world: World) -> None:
    app = create_app(make_settings(database, login_email_limit=3, login_ip_limit=100))
    api = Api(app)
    email = world.a.members["student"].email
    codes = [api.post("/api/v1/auth/login", {"email": email, "password": "wrong-password-1"}).status_code for _ in range(4)]
    assert codes == [401, 401, 401, 429]
    blocked = api.post("/api/v1/auth/login", {"email": email, "password": "wrong-password-1"})
    assert blocked.json()["error"]["code"] == "rate_limited"
    assert int(blocked.headers["Retry-After"]) > 0


def test_limit_is_shared_between_two_api_processes(database: TestDatabase, world: World) -> None:
    settings = make_settings(database, login_email_limit=2, login_ip_limit=100)
    first, second = Api(create_app(settings)), Api(create_app(settings))
    email = world.b.members["teacher"].email
    assert first.post("/api/v1/auth/login", {"email": email, "password": "wrong-password-1"}).status_code == 401
    assert second.post("/api/v1/auth/login", {"email": email, "password": "wrong-password-1"}).status_code == 401
    assert first.post("/api/v1/auth/login", {"email": email, "password": "wrong-password-1"}).status_code == 429


def test_per_ip_limit_applies_across_emails(database: TestDatabase, world: World) -> None:
    app = create_app(make_settings(database, login_email_limit=100, login_ip_limit=2, rate_limit_namespace="ip-test"))
    api = Api(app)
    emails = [m.email for m in world.a.members.values()]
    codes = [api.post("/api/v1/auth/login", {"email": e, "password": "wrong-password-1"}).status_code for e in emails[:3]]
    assert codes == [401, 401, 429]
