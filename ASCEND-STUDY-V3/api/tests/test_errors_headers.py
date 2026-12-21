"""Unified error format, localisation, security headers and health."""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from ascend_api.core.config import Settings
from ascend_api.main import create_app
from tests.conftest import PRODUCTION_HOST, Api, TestDatabase, make_settings, production_settings


def test_unknown_route_uses_the_error_envelope(api: Api) -> None:
    response = api.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    error = response.json()["error"]
    assert error["code"] == "not_found" and error["message"] and "details" in error


def test_messages_are_arabic_by_default_and_english_on_request(api: Api) -> None:
    arabic = api.get("/api/v1/auth/session").json()["error"]["message"]
    english = api.get("/api/v1/auth/session", headers={"Accept-Language": "en-US,en;q=0.9"}).json()["error"]["message"]
    assert any("\u0600" <= ch <= "\u06ff" for ch in arabic)
    assert english.isascii() and english != arabic


def test_validation_errors_list_fields_without_echoing_input(api: Api) -> None:
    response = api.post("/api/v1/auth/login", {"email": "not-an-email", "password": "secret-value-123"})
    assert response.status_code == 422
    body = response.json()["error"]
    assert body["code"] == "validation_error"
    assert any(d["field"].endswith("email") for d in body["details"]["fields"])
    assert "secret-value-123" not in response.text


def test_internal_errors_hide_details(database: TestDatabase) -> None:
    app = create_app(make_settings(database))

    @app.get("/boom")
    def boom() -> None:
        raise RuntimeError("database password is hunter2")

    client = TestClient(app, base_url="https://testserver", raise_server_exceptions=False)
    response = client.get("/boom")
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert "hunter2" not in response.text


def test_api_responses_carry_security_headers(api: Api) -> None:
    headers = api.get("/api/health").headers
    assert headers["x-content-type-options"] == "nosniff"
    assert "frame-ancestors 'none'" in headers["content-security-policy"]
    assert headers["referrer-policy"] == "no-referrer"
    assert "camera=()" in headers["permissions-policy"]
    assert headers["cross-origin-opener-policy"] == "same-origin"
    assert headers["cache-control"] == "no-store"


def test_health_and_meta_are_public(api: Api) -> None:
    assert api.get("/api/health").json() == {"status": "ok"}
    meta = api.get("/api/v1/meta").json()
    assert meta["api_version"] and meta["server_time"]


def test_docs_are_disabled_in_production(database: TestDatabase) -> None:
    app: Any = create_app(production_settings(database))
    client = TestClient(app, base_url=f"https://{PRODUCTION_HOST}")
    assert client.get("/api/docs").status_code == 404
    assert client.get("/api/v1/openapi.json").status_code == 404


def test_meta_publishes_session_lifetimes_for_the_client(api: Api, settings: Settings) -> None:
    meta = api.get("/api/v1/meta").json()
    assert meta["session_idle_days"] == settings.session_idle_days
    assert meta["session_absolute_days"] == settings.session_absolute_days
