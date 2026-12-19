import pytest
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from ascend_api.db import make_session_factory, system_scope, tenant_scope
from ascend_api.models import Subject, Tenant, User
from conftest import sign_in


def test_student_cannot_open_owner_routes(client):
    sign_in(client, "student@ascend.demo")
    res = client.get("/api/owner/members")
    assert res.status_code == 403
    assert res.json() == {"error": "forbidden"}


def test_owner_sees_only_own_tenant_members(client):
    sign_in(client, "owner@ascend.demo")
    emails = {m["email"] for m in client.get("/api/owner/members").json()["members"]}
    assert emails == {"owner@ascend.demo", "student@ascend.demo"}


def test_student_dashboard_has_subjects_and_tasks(client):
    sign_in(client, "student@ascend.demo")
    data = client.get("/api/me/dashboard").json()
    assert [s["title"] for s in data["subjects"]][:2] == ["Switching", "Processors"]
    assert len(data["subjects"]) == 7
    assert {t["kind"] for t in data["tasks"]} == {"study", "recall", "review"}


def test_other_tenant_student_sees_no_demo_data(client):
    sign_in(client, "student@other.demo")
    data = client.get("/api/me/dashboard").json()
    assert [s["title"] for s in data["subjects"]] == ["مادة معهد آخر"]
    assert data["tasks"] == []


def test_rls_hides_everything_without_a_tenant(database):
    factory = make_session_factory(database["app"])
    with system_scope(factory) as db:
        assert db.scalars(select(User)).all() == []
        assert db.scalars(select(Subject)).all() == []
        assert db.scalars(select(Tenant)).all() == []


def test_rls_scopes_rows_to_the_current_tenant(database):
    with Session(database["owner"]) as owner_db:
        tenants = {t.slug: t.id for t in owner_db.scalars(select(Tenant))}
    factory = make_session_factory(database["app"])
    with tenant_scope(factory, tenants["other-institute"]) as db:
        assert [u.email for u in db.scalars(select(User))] == ["student@other.demo"]


def test_app_role_is_not_privileged(database):
    with database["app"].connect() as conn:
        row = conn.execute(
            text("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user")
        ).one()
    assert row == (False, False)


def test_app_role_cannot_write_users(database):
    factory = make_session_factory(database["app"])
    with pytest.raises(Exception, match="permission denied"):
        with system_scope(factory) as db:
            db.execute(text("UPDATE users SET role = 'owner'"))
