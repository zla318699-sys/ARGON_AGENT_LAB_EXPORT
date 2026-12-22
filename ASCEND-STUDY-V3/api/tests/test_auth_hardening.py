"""Sign-in and database hardening: SEC-002, 003, 004, 009, 015, 017 and 019 of the 2026-12-21 audit.

- SEC-004: the application role never sees a password hash and cannot open a session or a tenant without a
  proof of the password. Its database context comes from a live session, never from settings it chooses.
- SEC-002 / SEC-015: failures are counted per (email, client network) and cleared on success, IPv6 clients
  are grouped by /64, the database keeps its own ceiling per account, and every tripped bucket is logged once.
- SEC-003: a password an administrator chose must be changed before the account can do anything else.
- SEC-009: two owners demoting each other cannot leave a tenant without an owner.
- SEC-017: the role rules hold in SQL too, not only in Python.
- SEC-019: a login with an outdated hash upgrades it.
"""

from __future__ import annotations

import hashlib
import importlib.util
import re
import secrets
import threading
import time
import uuid
from pathlib import Path
from typing import Any

import pytest
from argon2 import PasswordHasher, Type
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, IntegrityError

from ascend_api import admin, cli
from ascend_api.core.config import DATABASE_ACCOUNT_FAILURE_LIMIT
from ascend_api.core.security import Passwords, email_fingerprint
from ascend_api.main import create_app
from tests.conftest import (
    TEMPORARY_PASSWORD,
    TEST_PASSWORD,
    Api,
    TestDatabase,
    World,
    as_app,
    as_session,
    make_settings,
    session_for,
)

# The database's own ceiling on failed proofs per account and window (migration 0002). The API's limits
# are far lower; this one holds even when SQL runs as the application role without the API in front.
ACCOUNT_FAILURE_CAP = 200
CHALLENGE = re.compile(r"^\$argon2id\$v=19\$m=[0-9]+,t=[0-9]+,p=[0-9]+\$[A-Za-z0-9+/]{22}$")
WRONG = "wrong-password-1"


def stored_hash(database: TestDatabase, user_id: uuid.UUID) -> str:
    with database.migrator.connect() as conn:
        value = conn.execute(text("SELECT password_hash FROM public.users WHERE id = :u"), {"u": user_id}).scalar_one()
    return str(value)


def challenge(conn: Any, email: str, passwords: Passwords) -> str:
    params = passwords.parameters
    value = conn.execute(
        text("SELECT public.auth_login_challenge(:e, :m, :t, :p)"),
        {"e": email, "m": params["memory_cost"], "t": params["time_cost"], "p": params["parallelism"]},
    ).scalar_one()
    return str(value)


def db_login(conn: Any, email: str, proof: str) -> Any:
    return conn.execute(
        text("SELECT * FROM public.auth_login(:e, :p, :h, 3600, 86400, NULL, NULL, '')"),
        {"e": email, "p": proof, "h": secrets.token_bytes(32)},
    ).one()


def live_sessions(database: TestDatabase, user_id: uuid.UUID) -> int:
    with database.migrator.connect() as conn:
        count = conn.execute(
            text("SELECT count(*) FROM public.sessions WHERE user_id = :u AND revoked_at IS NULL"), {"u": user_id}
        ).scalar_one()
    return int(count)


def add_user(database: TestDatabase, passwords: Passwords, tenant_id: uuid.UUID, role: str) -> tuple[str, uuid.UUID]:
    email = f"{role}.{uuid.uuid4().hex[:8]}@example.test"
    user_id = admin.create_user(database.migrator, email=email, display_name=role, password_hash=passwords.hash(TEST_PASSWORD))
    admin.add_membership(database.migrator, tenant_id=tenant_id, user_id=user_id, role=role)
    return email, user_id


def active_owners(database: TestDatabase, tenant_id: uuid.UUID) -> int:
    with database.migrator.connect() as conn:
        count = conn.execute(
            text("SELECT count(*) FROM public.tenant_memberships WHERE tenant_id = :t AND role = 'owner' AND status = 'active'"),
            {"t": tenant_id},
        ).scalar_one()
    return int(count)


# --- SEC-004: no hashes, no sessions without a proof ------------------------------------------------


def test_the_old_credential_functions_are_gone(database: TestDatabase) -> None:
    with database.app.connect() as conn:
        for signature in (
            "public.auth_lookup_credentials(text)",
            "public.auth_create_session(bytea, uuid, integer, integer, integer, text, inet)",
            "public.auth_set_password(bytea, text, bytea, integer)",
        ):
            assert conn.execute(text("SELECT to_regprocedure(:s)"), {"s": signature}).scalar() is None, signature


def test_a_challenge_reveals_the_salt_and_parameters_but_never_the_hash(
    database: TestDatabase, world: World, passwords: Passwords
) -> None:
    member = world.a.members["teacher"]
    with database.app.connect() as conn:
        value = challenge(conn, member.email, passwords)
    assert CHALLENGE.match(value)
    assert stored_hash(database, member.user_id).startswith(value + "$")


def test_unknown_emails_get_stable_challenges_that_look_real(database: TestDatabase, passwords: Passwords) -> None:
    first, second = f"ghost.{uuid.uuid4().hex}@example.test", f"ghost.{uuid.uuid4().hex}@example.test"
    with database.app.connect() as conn:
        a1, a2, b = (
            challenge(conn, first, passwords),
            challenge(conn, first.upper(), passwords),
            challenge(conn, second, passwords),
        )
    assert CHALLENGE.match(a1) and CHALLENGE.match(b)
    assert a1 == a2  # the same address always gets the same salt, so repeating the question reveals nothing
    assert a1 != b
    params = passwords.parameters
    assert f"m={params['memory_cost']},t={params['time_cost']},p={params['parallelism']}$" in a1


def test_a_session_needs_a_proof_of_the_password(database: TestDatabase, world: World, passwords: Passwords) -> None:
    member = world.a.members["student"]
    before = live_sessions(database, member.user_id)
    with database.app.connect() as conn:
        refused = db_login(conn, member.email, "$argon2id$v=19$m=8192,t=1,p=1$" + "A" * 22 + "$" + "B" * 43)
        conn.commit()
        assert refused.status == "invalid"
        assert live_sessions(database, member.user_id) == before
        proof = passwords.proof(TEST_PASSWORD, challenge(conn, member.email, passwords))
        accepted = db_login(conn, member.email, proof)
        conn.commit()
    assert accepted.status == "ok" and accepted.user_id == member.user_id
    assert live_sessions(database, member.user_id) == before + 1


def test_disabled_accounts_get_no_session_even_with_the_right_proof(
    database: TestDatabase, world: World, passwords: Passwords
) -> None:
    member = world.a.members["student"]
    with database.migrator.begin() as conn:
        conn.execute(text("UPDATE public.users SET status = 'disabled' WHERE id = :u"), {"u": member.user_id})
    with database.app.connect() as conn:
        result = db_login(conn, member.email, passwords.proof(TEST_PASSWORD, challenge(conn, member.email, passwords)))
        conn.commit()
    assert result.status == "invalid"


def test_password_change_and_hash_upgrade_need_a_proof(database: TestDatabase, world: World) -> None:
    member = world.a.members["teacher"]
    original = stored_hash(database, member.user_id)
    token_hash = session_for(database, member.user_id, world.a.tenant_id)
    forged = "$argon2id$v=19$m=8192,t=1,p=1$" + "C" * 22 + "$" + "D" * 43
    with database.app.connect() as conn:
        changed = conn.execute(
            text("SELECT * FROM public.auth_change_password(:h, :proof, :new, :n, 3600, NULL, '')"),
            {"h": token_hash, "proof": forged, "new": forged, "n": secrets.token_bytes(32)},
        ).one()
        upgraded = conn.execute(
            text("SELECT public.auth_upgrade_hash(:h, :proof, :new)"), {"h": token_hash, "proof": forged, "new": forged}
        ).scalar_one()
        conn.commit()
    assert changed.status == "invalid" and upgraded is False
    assert stored_hash(database, member.user_id) == original


# --- SEC-004: the database context comes from a live session -----------------------------------------


def test_forged_context_settings_open_nothing(database: TestDatabase, world: World) -> None:
    owner = world.a.members["owner"]
    conn = database.app.connect()
    conn.begin()
    try:
        conn.execute(
            text("SELECT set_config('app.tenant_id', :t, true), set_config('app.user_id', :u, true)"),
            {"t": str(world.a.tenant_id), "u": str(owner.user_id)},
        )
        assert conn.execute(text("SELECT public.app_current_tenant()")).scalar() is None
        for table in ("tenants", "users", "tenant_memberships", "audit_events"):
            assert conn.execute(text(f"SELECT count(*) FROM public.{table}")).scalar() == 0, table
    finally:
        conn.close()


def test_only_a_live_session_opens_its_tenant(database: TestDatabase, world: World) -> None:
    owner = world.a.members["owner"]
    token_hash = session_for(database, owner.user_id, world.a.tenant_id)

    def visible_tenants() -> list[uuid.UUID]:
        conn = as_session(database, token_hash)
        try:
            return list(conn.execute(text("SELECT id FROM public.tenants")).scalars())
        finally:
            conn.close()

    assert visible_tenants() == [world.a.tenant_id]
    with database.migrator.begin() as conn:
        conn.execute(
            text("UPDATE public.sessions SET idle_expires_at = now() - interval '1 second' WHERE token_hash = :h"),
            {"h": token_hash},
        )
    assert visible_tenants() == []
    with database.migrator.begin() as conn:
        conn.execute(
            text("UPDATE public.sessions SET idle_expires_at = now() + interval '1 hour' WHERE token_hash = :h"),
            {"h": token_hash},
        )
        conn.execute(
            text("UPDATE public.tenant_memberships SET version = version + 1 WHERE tenant_id = :t AND user_id = :u"),
            {"t": world.a.tenant_id, "u": owner.user_id},
        )
    assert visible_tenants() == []  # a changed membership closes the tenant at once


def test_a_revoked_session_opens_nothing(api: Api, world: World, database: TestDatabase) -> None:
    api.login(world.a.members["owner"].email)
    token = api.session_cookie or ""
    token_hash = hashlib.sha256(token.encode()).digest()
    conn = as_session(database, token_hash)
    try:
        assert conn.execute(text("SELECT count(*) FROM public.tenants")).scalar() == 1
    finally:
        conn.close()
    assert api.post("/api/v1/auth/logout").status_code == 204
    conn = as_session(database, token_hash)
    try:
        assert conn.execute(text("SELECT count(*) FROM public.tenants")).scalar() == 0
    finally:
        conn.close()


def test_a_malformed_session_setting_fails_closed(database: TestDatabase) -> None:
    conn = database.app.connect()
    conn.begin()
    try:
        conn.execute(text("SELECT set_config('app.session', 'not-hex-at-all', true)"))
        with pytest.raises(DBAPIError):
            conn.execute(text("SELECT count(*) FROM public.tenants"))
    finally:
        conn.close()


# --- SEC-002 / SEC-015: fair rate limits that leave a trace -----------------------------------------


def wrong_login(api: Api, email: str) -> int:
    status: int = api.post("/api/v1/auth/login", {"email": email, "password": WRONG}).status_code
    return status


def test_failures_from_one_network_do_not_lock_out_another(database: TestDatabase, world: World) -> None:
    app = create_app(make_settings(database, login_email_limit=3))
    email = world.a.members["student"].email
    attacker = Api(app, peer="198.51.100.7")
    assert [wrong_login(attacker, email) for _ in range(4)] == [401, 401, 401, 429]
    owner_of_the_account = Api(app, peer="203.0.113.20")
    assert owner_of_the_account.login(email).status_code == 200


def test_a_successful_sign_in_clears_that_networks_failures(database: TestDatabase, world: World) -> None:
    app = create_app(make_settings(database, login_email_limit=3))
    email = world.a.members["student"].email
    client = Api(app, peer="198.51.100.8")
    assert [wrong_login(client, email) for _ in range(2)] == [401, 401]
    assert client.login(email).status_code == 200
    assert [wrong_login(client, email) for _ in range(4)] == [401, 401, 401, 429]


def test_failures_from_many_networks_meet_a_ceiling_per_account(database: TestDatabase, world: World) -> None:
    app = create_app(make_settings(database, login_email_limit=100, login_account_limit=4))
    email = world.a.members["student"].email
    assert [wrong_login(Api(app, peer=f"198.51.100.{n}"), email) for n in range(20, 24)] == [401] * 4
    assert Api(app, peer="198.51.100.30").login(email).status_code == 429


def test_ipv6_clients_in_one_64_share_a_network_bucket(database: TestDatabase, world: World) -> None:
    app = create_app(make_settings(database, login_network_failure_limit=2))
    emails = [m.email for m in world.a.members.values()]
    assert wrong_login(Api(app, peer="2001:db8:1:2::1"), emails[0]) == 401
    assert wrong_login(Api(app, peer="2001:db8:1:2:ffff:ffff:ffff:fffe"), emails[1]) == 401
    assert wrong_login(Api(app, peer="2001:db8:1:2:abcd::9"), emails[2]) == 429
    assert wrong_login(Api(app, peer="2001:db8:1:3::1"), emails[2]) == 401


def test_all_attempts_per_network_are_capped(database: TestDatabase, world: World) -> None:
    app = create_app(make_settings(database, login_network_limit=3))
    client = Api(app, peer="198.51.100.40")
    member = world.b.members["teacher"]
    codes = [client.login(member.email).status_code for _ in range(3)] + [wrong_login(client, member.email)]
    assert codes == [200, 200, 200, 429]


def test_a_tripped_bucket_is_logged_once_per_window(database: TestDatabase, world: World) -> None:
    app = create_app(make_settings(database, login_email_limit=2))
    member = world.a.members["teacher"]
    client = Api(app, peer="198.51.100.50")
    assert [wrong_login(client, member.email) for _ in range(5)] == [401, 401, 429, 429, 429]
    fingerprint = email_fingerprint(member.email, app.state.settings.fingerprint_secret)
    with database.migrator.connect() as conn:
        tripped = conn.execute(
            text("SELECT detail FROM public.auth_events WHERE kind = 'rate_limited' AND email_fingerprint = :f"),
            {"f": fingerprint},
        ).all()
    assert len(tripped) == 1
    assert tripped[0].detail == {"bucket": "login_email_network"}


def test_password_change_failures_share_the_login_bucket(database: TestDatabase, world: World) -> None:
    app = create_app(make_settings(database, login_email_limit=3))
    member = world.a.members["teacher"]
    client = Api(app, peer="198.51.100.60")
    assert client.login(member.email).status_code == 200
    change = {"current_password": "not-the-password", "new_password": "a-brand-new-passphrase"}
    assert [client.post("/api/v1/auth/password", change).status_code for _ in range(2)] == [400, 400]
    assert wrong_login(Api(app, peer="198.51.100.60"), member.email) == 401
    assert Api(app, peer="198.51.100.60").login(member.email).status_code == 429


def test_the_database_caps_failed_proofs_per_account(database: TestDatabase, world: World, passwords: Passwords) -> None:
    member = world.b.members["student"]
    forged = "$argon2id$v=19$m=8192,t=1,p=1$" + "E" * 22 + "$" + "F" * 43
    with database.app.connect() as conn:
        statuses = {db_login(conn, member.email, forged).status for _ in range(ACCOUNT_FAILURE_CAP)}
        conn.commit()
        assert statuses == {"invalid"}
        proof = passwords.proof(TEST_PASSWORD, challenge(conn, member.email, passwords))
        locked = db_login(conn, member.email, proof)
        conn.commit()
    assert locked.status == "locked" and locked.retry_after > 0
    with database.migrator.connect() as conn:
        events = conn.execute(
            text("SELECT count(*) FROM public.auth_events WHERE kind = 'rate_limited' AND user_id = :u"), {"u": member.user_id}
        ).scalar_one()
    assert events == 1


def test_the_apis_copy_of_the_database_ceiling_matches_the_migration() -> None:
    path = Path(__file__).resolve().parent.parent / "migrations" / "versions" / "0002_auth_hardening.py"
    spec = importlib.util.spec_from_file_location("_revision_0002", path)
    assert spec is not None and spec.loader is not None
    revision = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(revision)
    assert revision.ACCOUNT_FAILURE_LIMIT == DATABASE_ACCOUNT_FAILURE_LIMIT == ACCOUNT_FAILURE_CAP


@pytest.mark.parametrize("call", ["rl_hit(:k, 60, 1)", "rl_peek(:k, 60, 1)", "rl_reset(:k)"])
def test_the_app_cannot_touch_the_databases_account_buckets(database: TestDatabase, call: str) -> None:
    with database.app.connect() as conn, pytest.raises(DBAPIError):
        conn.execute(text(f"SELECT * FROM public.{call}"), {"k": f"account:{uuid.uuid4()}"})


# --- SEC-003: an administrator's password must be replaced first -----------------------------------


def test_an_admin_set_password_must_be_changed_before_anything_else(api: Api, world: World, app: Any) -> None:
    api.login(world.a.members["owner"].email)
    email = f"newcomer.{uuid.uuid4().hex[:8]}@example.test"
    created = api.post(
        "/api/v1/members",
        {"email": email, "display_name": "طالب جديد", "role": "student", "temporary_password": TEMPORARY_PASSWORD},
    )
    assert created.status_code == 201

    newcomer = Api(app)
    signed_in = newcomer.login(email, TEMPORARY_PASSWORD)
    assert signed_in.status_code == 200
    body = signed_in.json()
    assert body["password_change_required"] is True
    assert body["tenant"] is None and body["role"] is None and body["permissions"] == []

    blocked = newcomer.get("/api/v1/tenant")
    assert blocked.status_code == 403 and blocked.json()["error"]["code"] == "password_change_required"
    chosen = newcomer.post("/api/v1/auth/tenant", {"tenant_id": str(world.a.tenant_id)})
    assert chosen.status_code == 403 and chosen.json()["error"]["code"] == "password_change_required"
    assert newcomer.get("/api/v1/auth/session").json()["password_change_required"] is True

    changed = newcomer.post(
        "/api/v1/auth/password", {"current_password": TEMPORARY_PASSWORD, "new_password": "my-own-new-passphrase"}
    )
    assert changed.status_code == 204
    session = newcomer.get("/api/v1/auth/session").json()
    assert session["password_change_required"] is False
    assert session["tenant"]["id"] == str(world.a.tenant_id)  # the only membership is chosen for them
    assert newcomer.get("/api/v1/tenant").status_code == 200


def test_the_new_password_must_differ_from_the_current_one(api: Api, world: World) -> None:
    api.login(world.a.members["teacher"].email)
    response = api.post("/api/v1/auth/password", {"current_password": TEST_PASSWORD, "new_password": TEST_PASSWORD})
    assert response.status_code == 422
    assert response.json()["error"]["details"]["fields"] == [{"field": "body.new_password", "issue": "same_as_current"}]


def test_a_restricted_session_opens_no_tenant_in_the_database(database: TestDatabase, world: World) -> None:
    member = world.a.members["student"]
    with database.migrator.begin() as conn:
        conn.execute(text("UPDATE public.users SET password_must_change = true WHERE id = :u"), {"u": member.user_id})
    conn = as_app(database, world.a.tenant_id, member.user_id)
    try:
        assert conn.execute(text("SELECT public.app_current_tenant()")).scalar() is None
        assert conn.execute(text("SELECT count(*) FROM public.tenants")).scalar() == 0
    finally:
        conn.close()


def test_new_users_must_change_their_password_by_default(database: TestDatabase) -> None:
    with database.migrator.connect() as conn:
        default = conn.execute(
            text(
                "SELECT column_default FROM information_schema.columns "
                "WHERE table_name = 'users' AND column_name = 'password_must_change'"
            )
        ).scalar_one()
        writable = conn.execute(
            text(
                "SELECT has_column_privilege('ascend_app', 'public.users', 'password_must_change', 'INSERT') "
                "OR has_column_privilege('ascend_app', 'public.users', 'password_must_change', 'UPDATE')"
            )
        ).scalar_one()
    assert default == "true"
    assert writable is False


def test_cli_refuses_a_new_membership_while_the_password_is_admin_set(
    api: Api, world: World, database: TestDatabase, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    api.login(world.a.members["owner"].email)
    email = f"pending.{uuid.uuid4().hex[:8]}@example.test"
    api.post(
        "/api/v1/members",
        {"email": email, "display_name": "معلم", "role": "teacher", "temporary_password": TEMPORARY_PASSWORD},
    )
    monkeypatch.setenv("ASCEND_MIGRATION_DATABASE_URL", database.migrator_url)
    code = cli.main(["add-membership", "--tenant-slug", world.b.slug, "--email", email, "--role", "teacher"])
    assert code != 0
    assert "كلمة المرور" in capsys.readouterr().err
    user_id = admin.find_user(database.migrator, email)
    assert user_id is not None
    assert admin.find_membership(database.migrator, tenant_id=world.b.tenant_id, user_id=user_id) is None


# --- SEC-009: a tenant always keeps an active owner ---------------------------------------------------


def wait_until_blocked(database: TestDatabase, pid: int, seconds: float = 3.0) -> bool:
    deadline = time.monotonic() + seconds
    with database.app.connect() as probe:
        while time.monotonic() < deadline:
            if probe.execute(text("SELECT cardinality(pg_blocking_pids(:p)) > 0"), {"p": pid}).scalar():
                return True
            probe.commit()
            time.sleep(0.05)
    return False


def test_two_owners_demoting_each_other_leave_one_owner(database: TestDatabase, world: World, passwords: Passwords) -> None:
    tenant = world.a.tenant_id
    first = world.a.members["owner"].user_id
    _, second = add_user(database, passwords, tenant, "owner")
    demote = text(
        "UPDATE public.tenant_memberships SET role = 'teacher', version = version + 1 WHERE tenant_id = :t AND user_id = :u"
    )
    one, two = as_app(database, tenant, first), as_app(database, tenant, second)
    failures: list[BaseException] = []

    def demote_first() -> None:
        try:
            two.execute(demote, {"t": tenant, "u": first})
            two.commit()
        except DBAPIError as error:
            failures.append(error)
            two.rollback()

    try:
        one.execute(demote, {"t": tenant, "u": second})
        pid = two.execute(text("SELECT pg_backend_pid()")).scalar_one()
        racer = threading.Thread(target=demote_first)
        racer.start()
        wait_until_blocked(database, pid)
        one.commit()
        racer.join(15)
    finally:
        one.close()
        two.close()
    assert active_owners(database, tenant) == 1
    assert len(failures) == 1


def test_concurrent_demotions_through_the_api_keep_an_owner(
    database: TestDatabase, world: World, passwords: Passwords, app: Any
) -> None:
    tenant = world.a.tenant_id
    first = world.a.members["owner"]
    second_email, second = add_user(database, passwords, tenant, "owner")
    one, two = Api(app), Api(app)
    assert one.login(first.email).status_code == 200 and two.login(second_email).status_code == 200
    members = {m["user_id"]: m["id"] for m in one.get("/api/v1/members?limit=100").json()["items"]}
    barrier = threading.Barrier(2)
    results: list[int] = []

    def demote(client: Api, membership_id: str) -> None:
        barrier.wait()
        results.append(client.patch(f"/api/v1/members/{membership_id}", {"role": "teacher"}).status_code)

    threads = [
        threading.Thread(target=demote, args=(one, members[str(second)])),
        threading.Thread(target=demote, args=(two, members[str(first.user_id)])),
    ]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(30)
    assert len(results) == 2 and 500 not in results
    assert results.count(200) == 1
    assert active_owners(database, tenant) == 1


# --- SEC-017: role rules in SQL -------------------------------------------------------------------------


def test_an_institution_admin_cannot_write_owner_rows_in_sql(database: TestDatabase, world: World) -> None:
    tenant = world.a.tenant_id
    admin_member = world.a.members["institution_admin"]
    conn = as_app(database, tenant, admin_member.user_id)
    try:
        demoted = conn.execute(
            text("UPDATE public.tenant_memberships SET status = 'disabled' WHERE tenant_id = :t AND role = 'owner'"),
            {"t": tenant},
        ).rowcount
        assert demoted == 0
        with pytest.raises(DBAPIError, match="row-level security"):
            conn.execute(
                text("UPDATE public.tenant_memberships SET role = 'owner' WHERE tenant_id = :t AND user_id = :u"),
                {"t": tenant, "u": world.a.members["teacher"].user_id},
            )
    finally:
        conn.rollback()
        conn.close()


def test_audit_rows_must_name_the_caller(database: TestDatabase, world: World) -> None:
    owner = world.a.members["owner"]
    conn = as_app(database, world.a.tenant_id, owner.user_id)
    try:
        insert = text("INSERT INTO public.audit_events (tenant_id, actor_user_id, action) VALUES (:t, :u, 'own.action')")
        conn.execute(insert, {"t": world.a.tenant_id, "u": owner.user_id})  # the caller may name themselves
        with pytest.raises(DBAPIError, match="row-level security"):
            conn.execute(
                text("INSERT INTO public.audit_events (tenant_id, actor_user_id, action) VALUES (:t, :u, 'forged.actor')"),
                {"t": world.a.tenant_id, "u": world.a.members["student"].user_id},
            )
    finally:
        conn.rollback()
        conn.close()


def test_members_and_users_are_visible_to_managers_or_self(database: TestDatabase, world: World) -> None:
    student = world.a.members["student"]
    conn = as_app(database, world.a.tenant_id, student.user_id)
    try:
        assert list(conn.execute(text("SELECT user_id FROM public.tenant_memberships")).scalars()) == [student.user_id]
        assert list(conn.execute(text("SELECT id FROM public.users")).scalars()) == [student.user_id]
    finally:
        conn.close()
    manager = world.a.members["institution_admin"]
    conn = as_app(database, world.a.tenant_id, manager.user_id)
    try:
        assert conn.execute(text("SELECT count(*) FROM public.tenant_memberships")).scalar() == len(world.a.members)
    finally:
        conn.close()


# --- SEC-019 and the stored format ------------------------------------------------------------------------


def test_a_sign_in_upgrades_an_outdated_hash(api: Api, world: World, database: TestDatabase, passwords: Passwords) -> None:
    outdated = PasswordHasher(time_cost=1, memory_cost=4096, parallelism=1, type=Type.ID).hash(TEST_PASSWORD)
    email = f"legacy.{uuid.uuid4().hex[:8]}@example.test"
    user_id = admin.create_user(database.migrator, email=email, display_name="Legacy", password_hash=outdated)
    admin.add_membership(database.migrator, tenant_id=world.a.tenant_id, user_id=user_id, role="student")
    assert api.login(email).status_code == 200
    upgraded = stored_hash(database, user_id)
    params = passwords.parameters
    assert upgraded.startswith(f"$argon2id$v=19$m={params['memory_cost']},t={params['time_cost']},p={params['parallelism']}$")
    assert upgraded != outdated
    assert api.get("/api/v1/auth/session").status_code == 200  # the upgrade does not end the session


def test_the_stored_hash_format_is_pinned(database: TestDatabase) -> None:
    with pytest.raises(IntegrityError):
        admin.create_user(
            database.migrator,
            email=f"odd.{uuid.uuid4().hex[:8]}@example.test",
            display_name="Odd",
            password_hash="$argon2id$v=19$m=8192,t=1,p=1$c2hvcnQ$aGFzaA",
        )
