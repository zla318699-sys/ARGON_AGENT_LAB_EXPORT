"""RBAC matrix: every /api/v1 endpoint, every role, allowed and denied.

EXPECTED below is written by hand from the product's role rules, not derived from ROLE_PERMISSIONS, so a
wrong grant in the permission table fails here. A route missing from EXPECTED, or one that declares no
permission, fails too: new endpoints cannot skip authorization or this review.
"""

from __future__ import annotations

import re
import uuid
from typing import Any

import pytest
from fastapi.routing import APIRoute, RouteContext, iter_route_contexts

from ascend_api.core.permissions import PUBLIC, SESSION, route_permission
from tests.conftest import ROLES, Api, TestDatabase, World, build_world

EVERYONE = frozenset(ROLES)
MANAGERS = frozenset({"owner", "institution_admin"})
OWNER_ONLY = frozenset({"owner"})

# (method, path) -> "public", "session", or the roles that may call it.
EXPECTED: dict[tuple[str, str], str | frozenset[str]] = {
    ("GET", "/api/v1/auth/csrf"): "public",
    ("POST", "/api/v1/auth/login"): "public",
    ("GET", "/api/v1/meta"): "public",
    ("GET", "/api/v1/auth/session"): "session",
    ("POST", "/api/v1/auth/tenant"): "session",
    ("POST", "/api/v1/auth/logout"): "session",
    ("POST", "/api/v1/auth/password"): "session",
    ("GET", "/api/v1/tenant"): EVERYONE,
    ("PATCH", "/api/v1/tenant"): OWNER_ONLY,
    ("GET", "/api/v1/members"): MANAGERS,
    ("POST", "/api/v1/members"): MANAGERS,
    ("PATCH", "/api/v1/members/{membership_id}"): MANAGERS,
    ("GET", "/api/v1/audit"): MANAGERS,
    ("GET", "/api/v1/me/settings"): EVERYONE,
    ("PUT", "/api/v1/me/settings"): EVERYONE,
    ("PATCH", "/api/v1/me/profile"): EVERYONE,
}


def api_routes(app: Any) -> list[RouteContext]:
    """Every /api/v1 route, those of included routers too.

    FastAPI 0.168 keeps included routers as wrappers in app.routes, so a plain scan of app.routes sees
    none of them (this file once passed while checking nothing). iter_route_contexts gives each route
    with its full path and the dependencies it really runs with.
    """
    routes = [
        r
        for r in iter_route_contexts(app.routes)
        if isinstance(r.original_route, APIRoute) and (r.path or "").startswith("/api/v1")
    ]
    assert routes, "no /api/v1 routes found: the route walk is broken"
    return routes


def concrete_path(path: str) -> str:
    return re.sub(r"\{[^}]+\}", str(uuid.UUID(int=1)), path)


def test_every_route_declares_exactly_one_permission(app: Any) -> None:
    missing = [f"{sorted(r.methods or ())} {r.path}" for r in api_routes(app) if route_permission(r) is None]
    assert missing == []


@pytest.fixture(scope="module")
def clients(app: Any, database: TestDatabase, passwords: Any) -> dict[str, Api]:
    world: World = build_world(database, passwords)
    result = {}
    for role in ROLES:
        client = Api(app)
        assert client.login(world.a.members[role].email).status_code == 200
        result[role] = client
    return result


def calls(app: Any) -> list[tuple[str, str, Any]]:
    out = []
    for route in api_routes(app):
        for method in sorted((route.methods or set()) - {"HEAD", "OPTIONS"}):
            out.append((method, route.path, route_permission(route)))
    return out


def test_the_matrix_lists_every_route_and_nothing_else(app: Any) -> None:
    assert {(method, path) for method, path, _ in calls(app)} == set(EXPECTED)


def test_public_and_session_routes_declare_what_the_matrix_says(app: Any) -> None:
    for method, path, permission in calls(app):
        expected = EXPECTED[(method, path)]
        if expected == "public":
            assert permission is PUBLIC, (method, path)
        elif expected == "session":
            assert permission == SESSION, (method, path)
        else:
            assert permission not in (PUBLIC, SESSION), (method, path)


def test_matrix_allowed_and_denied_for_every_role(app: Any, clients: dict[str, Api]) -> None:
    failures = []
    for (method, path), allowed in EXPECTED.items():
        if isinstance(allowed, str):
            continue
        for role, client in clients.items():
            response = client.send(method, concrete_path(path), json={})
            status = response.status_code
            if role in allowed and (status in (401, 403) or status >= 500):
                failures.append(f"{role} should reach {method} {path} but got {status}")
            if role not in allowed and (status != 403 or response.json()["error"]["code"] != "forbidden"):
                failures.append(f"{role} must be denied {method} {path} but got {status}")
    assert failures == []


def test_every_role_can_read_its_own_session(clients: dict[str, Api]) -> None:
    for role, client in clients.items():
        response = client.get("/api/v1/auth/session")
        assert response.status_code == 200 and response.json()["role"] == role


def test_unauthenticated_calls_are_401_except_public(app: Any) -> None:
    anonymous = Api(app)
    failures = []
    for method, path, permission in calls(app):
        if permission is PUBLIC:
            continue
        response = anonymous.send(method, concrete_path(path), json={})
        if response.status_code != 401:
            failures.append(f"{method} {path} -> {response.status_code}")
    assert failures == []
