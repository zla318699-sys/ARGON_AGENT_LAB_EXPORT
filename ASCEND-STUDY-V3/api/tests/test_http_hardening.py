"""HTTP-layer hardening from the security review (docs/security/API-AUDIT-2026-12-21.md).

SEC-001 body size, SEC-005 forwarded addresses, SEC-006 root path and CSRF edge cases, SEC-008 control
characters and database errors, SEC-012 headers on 500s, SEC-018 validation details, SEC-020 slashes,
trusted hosts and HSTS.
"""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from typing import Any

import anyio
import pytest
from fastapi import Depends, FastAPI, Request
from fastapi.testclient import TestClient
from sqlalchemy.exc import DataError

from ascend_api.core.tenancy import client_ip, public
from ascend_api.main import create_app
from tests.conftest import (
    ORIGIN,
    PRODUCTION_HOST,
    TEMPORARY_PASSWORD,
    Api,
    TestDatabase,
    World,
    make_settings,
    production_settings,
)


def assert_api_headers(headers: Any) -> None:
    assert headers["x-content-type-options"] == "nosniff"
    assert "default-src 'none'" in headers["content-security-policy"]
    assert headers["cache-control"] == "no-store"
    assert headers["x-frame-options"] == "DENY"


def raw_request(app: FastAPI, method: str, path: str, headers: list[tuple[bytes, bytes]], body: bytes = b"") -> int:
    """Send one request straight to the ASGI app, so the method keeps the case it was given."""
    statuses: list[int] = []

    async def run() -> None:
        delivered = False

        async def receive() -> dict[str, Any]:
            nonlocal delivered
            if delivered:
                return {"type": "http.disconnect"}
            delivered = True
            return {"type": "http.request", "body": body, "more_body": False}

        async def send(message: dict[str, Any]) -> None:
            if message["type"] == "http.response.start":
                statuses.append(message["status"])

        scope = {
            "type": "http",
            "asgi": {"version": "3.0"},
            "http_version": "1.1",
            "method": method,
            "scheme": "https",
            "path": path,
            "raw_path": path.encode(),
            "root_path": "",
            "query_string": b"",
            "headers": [(b"host", b"testserver"), *headers],
            "client": ("127.0.0.1", 50000),
            "server": ("testserver", 443),
        }
        await app(scope, receive, send)

    anyio.run(run)
    return statuses[0]


# --- SEC-001: request body size -------------------------------------------------------------


@pytest.fixture()
def sink(database: TestDatabase) -> tuple[FastAPI, list[bytes]]:
    app = create_app(make_settings(database))
    received: list[bytes] = []

    @app.post("/api/v1/test-sink", dependencies=[Depends(public)])
    async def accept(request: Request) -> dict[str, int]:
        received.append(await request.body())
        return {"bytes": len(received[-1])}

    return app, received


def test_a_body_over_the_limit_is_refused_before_the_handler_runs(sink: tuple[FastAPI, list[bytes]]) -> None:
    app, received = sink
    client = Api(app)
    limit = client.settings.max_body_bytes
    response = client.post("/api/v1/test-sink", content=b"x" * (limit + 1))
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "request_too_large"
    assert_api_headers(response.headers)
    assert received == []


def test_a_chunked_body_over_the_limit_is_refused(sink: tuple[FastAPI, list[bytes]]) -> None:
    app, received = sink
    client = Api(app)
    limit = client.settings.max_body_bytes

    def chunks() -> Iterator[bytes]:
        for _ in range(limit // 1024 + 2):
            yield b"x" * 1024

    response = client.post("/api/v1/test-sink", content=chunks())
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "request_too_large"
    assert_api_headers(response.headers)
    assert received == []


def test_a_body_within_the_limit_is_accepted(sink: tuple[FastAPI, list[bytes]]) -> None:
    app, _ = sink
    client = Api(app)
    limit = client.settings.max_body_bytes
    response = client.post("/api/v1/test-sink", content=b"x" * limit)
    assert response.status_code == 200
    assert response.json() == {"bytes": limit}


def test_an_unparseable_content_length_is_refused(sink: tuple[FastAPI, list[bytes]]) -> None:
    app, received = sink
    status = raw_request(
        app,
        "POST",
        "/api/v1/test-sink",
        [(b"origin", ORIGIN.encode()), (b"content-length", b"12abc")],
        b"x" * 10,
    )
    assert status == 400
    assert received == []


# --- SEC-012: 500 responses carry the security headers ----------------------------------------


def test_internal_errors_carry_the_security_headers(database: TestDatabase) -> None:
    app = create_app(make_settings(database))

    @app.get("/api/v1/test-boom", dependencies=[Depends(public)])
    def boom() -> None:
        raise RuntimeError("boom")

    response = TestClient(app, base_url="https://testserver", raise_server_exceptions=False).get("/api/v1/test-boom")
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert_api_headers(response.headers)


# --- SEC-006: CSRF and headers whatever the path, root path and request shape --------------------


def test_csrf_is_enforced_under_a_root_path(app: Any) -> None:
    client = TestClient(app, base_url="https://testserver", root_path="/study")
    response = client.post("/study/api/v1/auth/login", json={"email": "someone@example.test", "password": "whatever"})
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "origin_rejected"


def test_csrf_is_enforced_on_every_path(app: Any) -> None:
    response = TestClient(app, base_url="https://testserver").post("/not-the-api", content=b"{}")
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "origin_rejected"


def test_api_headers_apply_under_a_root_path(app: Any) -> None:
    client = TestClient(app, base_url="https://testserver", root_path="/study")
    assert_api_headers(client.get("/study/api/health").headers)


def test_every_response_carries_the_base_headers(app: Any) -> None:
    headers = TestClient(app, base_url="https://testserver").get("/not-the-api").headers
    assert headers["x-content-type-options"] == "nosniff"
    assert headers["x-frame-options"] == "DENY"


def test_the_docs_page_is_left_out_of_the_api_policy_under_a_root_path(app: Any) -> None:
    client = TestClient(app, base_url="https://testserver", root_path="/study")
    response = client.get("/study/api/docs")
    assert response.status_code == 200
    assert "default-src 'none'" not in response.headers.get("content-security-policy", "")


def test_a_referer_from_an_allowed_origin_stands_in_for_origin(api: Api) -> None:
    token = api.csrf()
    response = api.client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.test", "password": "not-the-password"},
        headers={"Referer": f"{ORIGIN}/login", "X-CSRF-Token": token},
    )
    assert response.status_code != 403


def test_a_foreign_referer_is_rejected(api: Api) -> None:
    token = api.csrf()
    response = api.client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.test", "password": "not-the-password"},
        headers={"Referer": "https://evil.example/login", "X-CSRF-Token": token},
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "origin_rejected"


def test_an_opaque_origin_is_rejected(api: Api) -> None:
    token = api.csrf()
    response = api.client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.test", "password": "not-the-password"},
        headers={"Origin": "null", "X-CSRF-Token": token},
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "origin_rejected"


def test_a_lowercase_unsafe_method_still_needs_csrf(app: Any) -> None:
    body = b'{"email": "nobody@example.test", "password": "not-the-password"}'
    status = raw_request(app, "post", "/api/v1/auth/login", [(b"content-type", b"application/json")], body)
    assert status == 403


# --- SEC-018: validation details never echo attacker-chosen keys ---------------------------------


def test_validation_errors_do_not_echo_unknown_keys(api: Api) -> None:
    response = api.post("/api/v1/auth/login", {"email": "a@example.test", "password": "x", "<img src=x onerror=1>": 1})
    assert response.status_code == 422
    assert "<img" not in response.text
    assert {"field": "body", "issue": "extra_forbidden"} in response.json()["error"]["details"]["fields"]


def test_validation_error_details_are_capped(api: Api) -> None:
    body: dict[str, Any] = {"email": "a@example.test", "password": "x"} | {f"key{i}": i for i in range(200)}
    fields = api.post("/api/v1/auth/login", body).json()["error"]["details"]["fields"]
    assert 1 <= len(fields) <= 20


# --- SEC-008: control characters and database errors --------------------------------------------


@pytest.mark.parametrize("email", ["a\x00b@example.test", "a\x07b@example.test", "ab@exa\x1fmple.test"])
def test_control_characters_in_an_email_are_a_validation_error(api: Api, email: str) -> None:
    response = api.post("/api/v1/auth/login", {"email": email, "password": "not-the-password"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


@pytest.mark.parametrize("name", ["bad\x00name", "bad\x1bname"])
def test_control_characters_in_a_display_name_are_a_validation_error(api: Api, world: World, name: str) -> None:
    api.login(world.a.members["owner"].email)
    response = api.post(
        "/api/v1/members",
        {
            "email": f"ctl.{uuid.uuid4().hex[:8]}@example.test",
            "display_name": name,
            "role": "student",
            "temporary_password": TEMPORARY_PASSWORD,
        },
    )
    assert response.status_code == 422


def test_control_characters_in_a_tenant_name_are_a_validation_error(api: Api, world: World) -> None:
    api.login(world.a.members["owner"].email)
    assert api.patch("/api/v1/tenant", {"name": "معهد\x00الاختبار"}).status_code == 422


def test_a_data_error_is_a_validation_error_not_a_crash(database: TestDatabase) -> None:
    app = create_app(make_settings(database))

    @app.get("/api/v1/test-data-error", dependencies=[Depends(public)])
    def data_error() -> None:
        raise DataError("SELECT 1", {}, ValueError("bad value"))

    client = TestClient(app, base_url="https://testserver", raise_server_exceptions=False)
    response = client.get("/api/v1/test-data-error")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


# --- SEC-005: forwarded addresses ------------------------------------------------------------------


def peer_seen_by(database: TestDatabase, peer: str, forwarded: list[str], trusted: list[str]) -> str:
    app = create_app(make_settings(database, trusted_proxies=trusted))
    seen: list[str] = []

    @app.get("/api/v1/test-peer", dependencies=[Depends(public)])
    def peer_route(request: Request) -> None:
        seen.append(client_ip(request))

    client = TestClient(app, base_url="https://testserver", client=(peer, 50000))
    client.get("/api/v1/test-peer", headers=[("X-Forwarded-For", value) for value in forwarded])
    return seen[0]


def test_without_trusted_proxies_the_peer_is_the_client(database: TestDatabase) -> None:
    assert peer_seen_by(database, "203.0.113.9", ["198.51.100.7"], []) == "203.0.113.9"


def test_forwarded_for_from_an_untrusted_peer_is_ignored(database: TestDatabase) -> None:
    assert peer_seen_by(database, "203.0.113.9", ["198.51.100.7"], ["10.0.0.0/8"]) == "203.0.113.9"


def test_the_first_untrusted_address_from_the_right_is_the_client(database: TestDatabase) -> None:
    seen = peer_seen_by(database, "10.0.0.2", ["6.6.6.6, 198.51.100.7, 10.0.0.3"], ["10.0.0.0/8"])
    assert seen == "198.51.100.7"


def test_every_forwarded_for_line_is_read(database: TestDatabase) -> None:
    assert peer_seen_by(database, "10.0.0.2", ["6.6.6.6", "198.51.100.7"], ["10.0.0.0/8"]) == "198.51.100.7"


def test_a_malformed_entry_stops_the_walk_at_the_last_trusted_hop(database: TestDatabase) -> None:
    assert peer_seen_by(database, "10.0.0.2", ["not-an-address, 10.0.0.3"], ["10.0.0.0/8"]) == "10.0.0.3"


# --- SEC-020: slashes, hosts and HSTS --------------------------------------------------------------


def test_trailing_slashes_are_not_redirected(api: Api) -> None:
    response = api.client.get("/api/v1/auth/session/", follow_redirects=False)
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_production_sends_hsts(database: TestDatabase) -> None:
    client = TestClient(create_app(production_settings(database)), base_url=f"https://{PRODUCTION_HOST}")
    assert "max-age=" in client.get("/api/health").headers["strict-transport-security"]


def test_development_sends_no_hsts(api: Api) -> None:
    assert "strict-transport-security" not in api.get("/api/health").headers


def test_production_refuses_unknown_hosts(database: TestDatabase) -> None:
    client = TestClient(create_app(production_settings(database)), base_url="https://evil.example")
    response = client.get("/api/health")
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "host_rejected"
    assert response.headers["x-content-type-options"] == "nosniff"


def test_production_accepts_its_own_host(database: TestDatabase) -> None:
    client = TestClient(create_app(production_settings(database)), base_url=f"https://{PRODUCTION_HOST}")
    assert client.get("/api/health").status_code == 200
