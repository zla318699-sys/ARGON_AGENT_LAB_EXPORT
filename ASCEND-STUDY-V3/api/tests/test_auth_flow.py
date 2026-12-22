"""Sign-in, sessions, CSRF and Origin checks through the API."""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import text

from ascend_api import admin
from ascend_api.core.security import Passwords
from tests.conftest import ORIGIN, TEST_PASSWORD, Api, TestDatabase, World


def set_cookie_headers(response: Any) -> list[str]:
    return response.headers.get_list("set-cookie")


def test_csrf_endpoint_sets_a_readable_strict_cookie(api: Api) -> None:
    response = api.get("/api/v1/auth/csrf")
    assert response.status_code == 200
    cookie = next(c for c in set_cookie_headers(response) if c.startswith(api.settings.csrf_cookie_name))
    assert "Secure" in cookie and "SameSite=strict" in cookie.replace("Strict", "strict") and "Path=/" in cookie
    assert "HttpOnly" not in cookie


def test_login_without_csrf_header_is_rejected(api: Api, world: World) -> None:
    api.csrf()
    response = api.client.post(
        "/api/v1/auth/login",
        json={"email": world.a.members["student"].email, "password": TEST_PASSWORD},
        headers={"Origin": ORIGIN},
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "csrf_failed"


def test_login_from_foreign_origin_is_rejected(api: Api, world: World) -> None:
    token = api.csrf()
    response = api.client.post(
        "/api/v1/auth/login",
        json={"email": world.a.members["student"].email, "password": TEST_PASSWORD},
        headers={"Origin": "https://evil.example", "X-CSRF-Token": token},
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "origin_rejected"


def test_missing_origin_and_referer_is_rejected(api: Api, world: World) -> None:
    token = api.csrf()
    response = api.client.post(
        "/api/v1/auth/login",
        json={"email": world.a.members["student"].email, "password": TEST_PASSWORD},
        headers={"X-CSRF-Token": token},
    )
    assert response.status_code == 403


def test_wrong_password_and_unknown_email_look_the_same(api: Api, world: World) -> None:
    wrong = api.post("/api/v1/auth/login", {"email": world.a.members["student"].email, "password": "wrong-password-1"})
    unknown = api.post("/api/v1/auth/login", {"email": "nobody@example.test", "password": "wrong-password-1"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()
    assert wrong.json()["error"]["code"] == "invalid_credentials"


def test_successful_login_sets_hardened_session_cookie(api: Api, world: World) -> None:
    response = api.login(world.a.members["student"].email)
    assert response.status_code == 200
    cookie = next(c for c in set_cookie_headers(response) if c.startswith(api.settings.session_cookie_name))
    assert cookie.startswith("__Host-")
    for flag in ("HttpOnly", "Secure", "Path=/"):
        assert flag in cookie
    assert "samesite=lax" in cookie.lower()
    token = api.session_cookie
    assert token and token not in response.text  # the token never appears in a body


def test_session_endpoint_describes_user_tenant_and_permissions(api: Api, world: World) -> None:
    api.login(world.a.members["student"].email)
    body = api.get("/api/v1/auth/session").json()
    assert body["user"]["email"] == world.a.members["student"].email
    assert body["tenant"]["id"] == str(world.a.tenant_id)
    assert body["role"] == "student"
    assert "learning:self" in body["permissions"] and "members:manage" not in body["permissions"]


def test_only_the_token_hash_is_stored(api: Api, world: World, database: TestDatabase) -> None:
    api.login(world.a.members["student"].email)
    token = api.session_cookie
    with database.migrator.connect() as conn:
        stored = conn.execute(
            text("SELECT count(*) FROM public.sessions WHERE token_hash = sha256(convert_to(:t, 'UTF8'))"), {"t": token}
        ).scalar()
        # Any column of any session row, read as text: the token itself must appear nowhere.
        anywhere = conn.execute(
            text("SELECT count(*) FROM public.sessions s WHERE strpos(s::text, :t) > 0"), {"t": token}
        ).scalar()
    assert stored == 1 and anywhere == 0


def test_logout_revokes_the_session_server_side(api: Api, world: World, app: Any) -> None:
    api.login(world.a.members["student"].email)
    stolen = api.session_cookie
    assert api.post("/api/v1/auth/logout").status_code == 204
    replay = Api(app)
    replay.client.cookies.set(api.settings.session_cookie_name, stolen or "", domain="testserver")
    assert replay.get("/api/v1/auth/session").status_code == 401


def test_login_rotates_any_existing_session(api: Api, world: World, app: Any) -> None:
    api.login(world.a.members["student"].email)
    first = api.session_cookie
    api.login(world.a.members["student"].email)
    second = api.session_cookie
    assert first != second
    replay = Api(app)
    replay.client.cookies.set(api.settings.session_cookie_name, first or "", domain="testserver")
    assert replay.get("/api/v1/auth/session").status_code == 401


def test_unauthenticated_request_gets_401(api: Api) -> None:
    response = api.get("/api/v1/auth/session")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


def multi_member(database: TestDatabase, world: World, passwords: Passwords) -> str:
    email = f"multi.{uuid.uuid4().hex[:6]}@example.test"
    user_id = admin.create_user(database.migrator, email=email, display_name="Multi", password_hash=passwords.hash(TEST_PASSWORD))
    admin.add_membership(database.migrator, tenant_id=world.a.tenant_id, user_id=user_id, role="student")
    admin.add_membership(database.migrator, tenant_id=world.b.tenant_id, user_id=user_id, role="teacher")
    return email


def test_multi_membership_requires_choosing_a_tenant(
    api: Api, world: World, database: TestDatabase, passwords: Passwords
) -> None:
    email = multi_member(database, world, passwords)
    response = api.post("/api/v1/auth/login", {"email": email, "password": TEST_PASSWORD})
    assert response.status_code == 200
    assert response.json()["tenant"] is None
    assert {m["tenant_id"] for m in response.json()["memberships"]} == {str(world.a.tenant_id), str(world.b.tenant_id)}
    assert api.get("/api/v1/tenant").json()["error"]["code"] == "tenant_required"
    before = api.session_cookie
    chosen = api.post("/api/v1/auth/tenant", {"tenant_id": str(world.b.tenant_id)})
    assert chosen.status_code == 200 and chosen.json()["role"] == "teacher"
    assert api.session_cookie != before  # rotated on tenant selection
    assert api.get("/api/v1/tenant").json()["id"] == str(world.b.tenant_id)


def test_cannot_select_a_tenant_without_membership(api: Api, world: World) -> None:
    api.login(world.a.members["student"].email)
    response = api.post("/api/v1/auth/tenant", {"tenant_id": str(world.b.tenant_id)})
    assert response.status_code == 403


def test_disabled_membership_cannot_sign_in(api: Api, world: World, database: TestDatabase) -> None:
    member = world.a.members["student"]
    admin.set_membership_status(database.migrator, tenant_id=world.a.tenant_id, user_id=member.user_id, status="disabled")
    response = api.login(member.email)
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "no_membership"


def expire(database: TestDatabase, token: str, column: str) -> None:
    with database.migrator.begin() as conn:
        conn.execute(
            text(
                f"UPDATE public.sessions SET {column} = now() - interval '1 minute' "
                "WHERE token_hash = sha256(convert_to(:t, 'UTF8'))"
            ),
            {"t": token},
        )


def test_idle_timeout_ends_the_session(api: Api, world: World, database: TestDatabase) -> None:
    api.login(world.a.members["student"].email)
    expire(database, api.session_cookie or "", "idle_expires_at")
    response = api.get("/api/v1/auth/session")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "session_expired"


def test_absolute_timeout_ends_the_session(api: Api, world: World, database: TestDatabase) -> None:
    api.login(world.a.members["student"].email)
    expire(database, api.session_cookie or "", "absolute_expires_at")
    assert api.get("/api/v1/auth/session").json()["error"]["code"] == "session_expired"


def test_session_lifetimes_follow_settings(api: Api, world: World, database: TestDatabase) -> None:
    api.login(world.a.members["student"].email)
    with database.migrator.connect() as conn:
        idle, absolute = conn.execute(
            text(
                "SELECT extract(epoch FROM idle_expires_at - created_at), extract(epoch FROM absolute_expires_at - created_at) "
                "FROM public.sessions WHERE token_hash = sha256(convert_to(:t, 'UTF8'))"
            ),
            {"t": api.session_cookie},
        ).one()
    assert round(float(idle)) == 7 * 86400 and round(float(absolute)) == 30 * 86400


def test_password_change_revokes_other_sessions(api: Api, world: World, app: Any) -> None:
    member = world.a.members["teacher"]
    other_device = Api(app)
    other_device.login(member.email)
    api.login(member.email)
    response = api.post("/api/v1/auth/password", {"current_password": TEST_PASSWORD, "new_password": "a-brand-new-passphrase"})
    assert response.status_code == 204
    assert api.get("/api/v1/auth/session").status_code == 200  # this device got a fresh session
    ended = other_device.get("/api/v1/auth/session")
    assert ended.status_code == 401
    assert ended.json()["error"]["code"] == "session_expired"  # the other device is told its session ended
    fresh = Api(app)
    assert fresh.login(member.email, "a-brand-new-passphrase").status_code == 200


def test_password_change_requires_the_current_password(api: Api, world: World) -> None:
    api.login(world.a.members["teacher"].email)
    response = api.post(
        "/api/v1/auth/password", {"current_password": "not-the-password", "new_password": "a-brand-new-passphrase"}
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_credentials"


def test_role_change_revokes_the_members_sessions(api: Api, world: World, app: Any) -> None:
    student = world.a.members["student"]
    student_client = Api(app)
    student_client.login(student.email)
    api.login(world.a.members["owner"].email)
    members = api.get("/api/v1/members").json()["items"]
    membership_id = next(m["id"] for m in members if m["user_id"] == str(student.user_id))
    assert api.patch(f"/api/v1/members/{membership_id}", {"role": "teacher"}).status_code == 200
    ended = student_client.get("/api/v1/auth/session")
    assert ended.status_code == 401
    assert ended.json()["error"]["code"] == "session_expired"


def test_auth_events_record_success_and_failure(api: Api, world: World, database: TestDatabase) -> None:
    member = world.a.members["student"]
    api.post("/api/v1/auth/login", {"email": member.email, "password": "wrong-password-1"})
    api.login(member.email)
    with database.migrator.connect() as conn:
        kinds = (
            conn.execute(text("SELECT kind FROM public.auth_events WHERE user_id = :u ORDER BY id"), {"u": member.user_id})
            .scalars()
            .all()
        )
    assert "login_failed" in kinds and "login_success" in kinds
