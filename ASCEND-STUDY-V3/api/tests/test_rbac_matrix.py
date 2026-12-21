"""RBAC matrix: every /api/v1 endpoint, every role, allowed and denied.

The expected answer comes from the permission each route declares and the
role-permission table. A route without a declared permission fails the test,
so new endpoints cannot skip authorization.
"""

from __future__ import annotations

import re
import uuid
from typing import Any

import pytest
from fastapi.routing import APIRoute

from ascend_api.core.permissions import PUBLIC, ROLE_PERMISSIONS, SESSION, route_permission
from tests.conftest import ROLES, Api, TestDatabase, World, build_world


def api_routes(app: Any) -> list[APIRoute]:
    return [r for r in app.routes if isinstance(r, APIRoute) and r.path.startswith("/api/v1")]


def concrete_path(path: str) -> str:
    return re.sub(r"\{[^}]+\}", str(uuid.UUID(int=1)), path)


def test_every_route_declares_exactly_one_permission(app: Any) -> None:
    missing = [f"{sorted(r.methods)} {r.path}" for r in api_routes(app) if route_permission(r) is None]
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
        for method in sorted(route.methods - {"HEAD", "OPTIONS"}):
            out.append((method, route.path, route_permission(route)))
    return out


def test_matrix_allowed_and_denied_for_every_role(app: Any, clients: dict[str, Api]) -> None:
    failures = []
    for method, path, permission in calls(app):
        if permission in (PUBLIC, SESSION):
            continue
        for role, client in clients.items():
            response = client.send(method, concrete_path(path), json={})
            allowed = permission in ROLE_PERMISSIONS[role]
            if allowed and response.status_code in (401, 403):
                failures.append(f"{role} should reach {method} {path} but got {response.status_code}")
            if not allowed and response.status_code != 403:
                failures.append(f"{role} must be denied {method} {path} but got {response.status_code}")
    assert failures == []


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


def test_owner_has_every_permission() -> None:
    every = set().union(*ROLE_PERMISSIONS.values())
    assert ROLE_PERMISSIONS["owner"] == every


def test_students_cannot_manage_anything() -> None:
    assert not any(p.value.endswith(":manage") for p in ROLE_PERMISSIONS["student"])
