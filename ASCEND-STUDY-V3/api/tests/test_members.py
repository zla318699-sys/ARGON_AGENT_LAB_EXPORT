"""Member management, tenant settings and audit through the API."""

from __future__ import annotations

import uuid
from typing import Any

import pytest

from tests.conftest import TEMPORARY_PASSWORD, Api, World


def new_member(api: Api, role: str, email: str | None = None) -> Any:
    return api.post(
        "/api/v1/members",
        {
            "email": email or f"new.{uuid.uuid4().hex[:8]}@example.test",
            "display_name": "عضو جديد",
            "role": role,
            "temporary_password": TEMPORARY_PASSWORD,
        },
    )


def test_owner_creates_a_student_who_can_then_sign_in(api: Api, world: World, app: Any) -> None:
    api.login(world.a.members["owner"].email)
    email = f"fresh.{uuid.uuid4().hex[:8]}@example.test"
    created = new_member(api, "student", email)
    assert created.status_code == 201
    assert created.json()["role"] == "student" and created.json()["email"] == email
    newcomer = Api(app)
    assert newcomer.login(email, TEMPORARY_PASSWORD).status_code == 200


def test_institution_admin_cannot_create_or_promote_owners(api: Api, world: World) -> None:
    api.login(world.a.members["institution_admin"].email)
    assert new_member(api, "owner").status_code == 403
    members = api.get("/api/v1/members").json()["items"]
    teacher = next(m for m in members if m["role"] == "teacher")
    assert api.patch(f"/api/v1/members/{teacher['id']}", {"role": "owner"}).status_code == 403


def test_institution_admin_cannot_change_an_owner(api: Api, world: World) -> None:
    api.login(world.a.members["institution_admin"].email)
    members = api.get("/api/v1/members").json()["items"]
    owner = next(m for m in members if m["role"] == "owner")
    assert api.patch(f"/api/v1/members/{owner['id']}", {"status": "disabled"}).status_code == 403


def test_last_owner_cannot_be_demoted_or_disabled(api: Api, world: World) -> None:
    api.login(world.a.members["owner"].email)
    members = api.get("/api/v1/members").json()["items"]
    owner = next(m for m in members if m["role"] == "owner")
    response = api.patch(f"/api/v1/members/{owner['id']}", {"role": "teacher"})
    assert response.status_code == 409 and response.json()["error"]["code"] == "last_owner"


def test_members_list_shows_only_this_tenant(api: Api, world: World) -> None:
    api.login(world.a.members["owner"].email)
    emails = {m["email"] for m in api.get("/api/v1/members").json()["items"]}
    assert emails == {m.email for m in world.a.members.values()}


def test_member_from_another_tenant_cannot_be_patched(api: Api, world: World) -> None:
    api.login(world.b.members["owner"].email)
    b_members = api.get("/api/v1/members").json()["items"]
    api.login(world.a.members["owner"].email)
    response = api.patch(f"/api/v1/members/{b_members[0]['id']}", {"role": "student"})
    assert response.status_code == 404


def test_an_email_from_another_tenant_never_names_that_tenant(api: Api, world: World) -> None:
    api.login(world.a.members["owner"].email)
    response = new_member(api, "student", world.b.members["student"].email)
    assert world.b.slug not in response.text and str(world.b.tenant_id) not in response.text


@pytest.mark.xfail(
    strict=True,
    reason="SEC-007 open: 409 for an address with an account elsewhere tells it apart from a new one. "
    "The invitation flow (build task T13) answers every address the same way.",
)
def test_adding_an_address_answers_the_same_whether_or_not_it_has_an_account(api: Api, world: World) -> None:
    api.login(world.a.members["owner"].email)
    fresh = new_member(api, "student")
    known = new_member(api, "student", world.b.members["student"].email)
    assert known.status_code == fresh.status_code


def test_member_changes_are_audited(api: Api, world: World) -> None:
    api.login(world.a.members["owner"].email)
    created = new_member(api, "teacher").json()
    api.patch(f"/api/v1/members/{created['id']}", {"role": "student"})
    actions = [e["action"] for e in api.get("/api/v1/audit").json()["items"]]
    assert "member.created" in actions and "member.updated" in actions


def test_tenant_rename_is_owner_only_and_audited(api: Api, world: World, app: Any) -> None:
    admin_client = Api(app)
    admin_client.login(world.a.members["institution_admin"].email)
    assert admin_client.patch("/api/v1/tenant", {"name": "اسم جديد"}).status_code == 403
    api.login(world.a.members["owner"].email)
    assert api.patch("/api/v1/tenant", {"name": "اسم جديد للمعهد"}).json()["name"] == "اسم جديد للمعهد"
    assert any(e["action"] == "tenant.updated" for e in api.get("/api/v1/audit").json()["items"])


def test_audit_log_is_tenant_scoped(api: Api, world: World) -> None:
    api.login(world.b.members["owner"].email)
    new_member(api, "student")
    api.login(world.a.members["owner"].email)
    for event in api.get("/api/v1/audit?limit=100").json()["items"]:
        assert event["tenant_id"] == str(world.a.tenant_id)


def test_pagination_is_bounded(api: Api, world: World) -> None:
    api.login(world.a.members["owner"].email)
    assert api.get("/api/v1/members?limit=1000").status_code == 422
    page = api.get("/api/v1/members?limit=2&offset=1").json()
    assert page["limit"] == 2 and page["offset"] == 1 and len(page["items"]) <= 2 and page["total"] >= 4


def test_weak_temporary_password_is_rejected(api: Api, world: World) -> None:
    api.login(world.a.members["owner"].email)
    response = api.post(
        "/api/v1/members",
        {"email": "weak@example.test", "display_name": "x", "role": "student", "temporary_password": "Zq9xW"},
    )
    assert response.status_code == 422
    assert "Zq9xW" not in response.text  # inputs are never echoed back


def test_settings_default_then_update_and_stay_private(api: Api, world: World, app: Any) -> None:
    api.login(world.a.members["student"].email)
    defaults = api.get("/api/v1/me/settings").json()
    assert defaults["review_schedule"] == ["1d", "4d", "7d", "14d", "1M", "2M"]
    assert defaults["numerals"] == "latn" and defaults["timezone"] == "Africa/Cairo"
    updated = api.put("/api/v1/me/settings", {**defaults, "numerals": "arab", "review_schedule": ["1d", "3d", "10d", "1M"]})
    assert updated.status_code == 200 and updated.json()["numerals"] == "arab"
    other = Api(app)
    other.login(world.a.members["teacher"].email)
    assert other.get("/api/v1/me/settings").json()["numerals"] == "latn"


def test_invalid_settings_are_rejected(api: Api, world: World) -> None:
    api.login(world.a.members["student"].email)
    current = api.get("/api/v1/me/settings").json()
    for bad in (
        {"review_schedule": ["4d", "1d"]},
        {"review_schedule": []},
        {"timezone": "Mars/Olympus"},
        {"daily_goal_minutes": 5000},
        {"sleep_start": "25:00"},
    ):
        assert api.put("/api/v1/me/settings", {**current, **bad}).status_code == 422, bad


def test_display_name_update_on_profile(api: Api, world: World) -> None:
    api.login(world.a.members["student"].email)
    response = api.patch("/api/v1/me/profile", {"display_name": "طالب مجتهد", "locale": "en"})
    assert response.status_code == 200
    assert api.get("/api/v1/auth/session").json()["user"]["display_name"] == "طالب مجتهد"
    assert set(response.json()) == {"id", "email", "display_name", "locale"}  # nothing else about the account
