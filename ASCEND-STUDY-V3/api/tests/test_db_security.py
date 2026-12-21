"""Database-level security, checked through direct connections (not through the API)."""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.exc import DBAPIError, ProgrammingError

from ascend_api import dbadmin
from ascend_api.core.db import Database
from tests.conftest import TestDatabase, World, as_app


def test_app_role_is_not_superuser_and_cannot_bypass_rls(database: TestDatabase) -> None:
    with database.app.connect() as conn:
        row = conn.execute(
            text("SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname = current_user")
        ).one()
    assert tuple(row) == (False, False, False, False)


def test_app_role_owns_no_tables_or_functions(database: TestDatabase) -> None:
    with database.migrator.connect() as conn:
        tables = conn.execute(text("SELECT count(*) FROM pg_tables WHERE tableowner = 'ascend_app'")).scalar_one()
        funcs = conn.execute(
            text("SELECT count(*) FROM pg_proc p JOIN pg_roles r ON r.oid = p.proowner WHERE r.rolname = 'ascend_app'")
        ).scalar_one()
    assert tables == 0 and funcs == 0


def test_every_tenant_table_has_forced_rls_a_policy_and_an_index(database: TestDatabase) -> None:
    with database.migrator.connect() as conn:
        tables = (
            conn.execute(
                text(
                    "SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables t "
                    "ON t.table_name = c.table_name AND t.table_schema = c.table_schema "
                    "WHERE c.table_schema = 'public' AND c.column_name = 'tenant_id' AND t.table_type = 'BASE TABLE'"
                )
            )
            .scalars()
            .all()
        )
        assert tables, "expected tenant tables"
        problems = []
        for table in tables:
            rls = conn.execute(
                text("SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE oid = to_regclass(:t)"),
                {"t": f"public.{table}"},
            ).one()
            policies = conn.execute(text("SELECT count(*) FROM pg_policies WHERE tablename = :t"), {"t": table}).scalar()
            indexed = conn.execute(
                text(
                    "SELECT count(*) FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid "
                    "AND a.attnum = i.indkey[0] WHERE i.indrelid = to_regclass(:t) AND a.attname = 'tenant_id'"
                ),
                {"t": f"public.{table}"},
            ).scalar()
            nullable = conn.execute(
                text("SELECT is_nullable FROM information_schema.columns WHERE table_name = :t AND column_name = 'tenant_id'"),
                {"t": table},
            ).scalar()
            if table == "sessions":
                continue  # global table, function-only; tenant_id there is the selected tenant
            if not (rls[0] and rls[1]) or not policies or not indexed or nullable != "NO":
                problems.append((table, tuple(rls), policies, indexed, nullable))
    assert problems == []


def test_security_definer_functions_pin_search_path_and_are_not_public(database: TestDatabase) -> None:
    with database.migrator.connect() as conn:
        rows = conn.execute(
            text(
                "SELECT p.proname, p.proconfig, "
                "EXISTS (SELECT 1 FROM aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a WHERE a.grantee = 0) "
                "FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace "
                "WHERE n.nspname = 'public' AND p.prosecdef"
            )
        ).all()
    assert rows, "expected SECURITY DEFINER functions"
    for name, config, public_execute in rows:
        assert config and any(c.startswith("search_path=") for c in config), name
        assert not public_execute, f"{name} is executable by PUBLIC"


def test_app_cannot_touch_function_only_tables(database: TestDatabase) -> None:
    for table in ("sessions", "auth_events", "rate_limits"):
        with database.app.connect() as conn, pytest.raises(ProgrammingError):
            conn.execute(text(f"SELECT * FROM public.{table} LIMIT 1"))


def test_app_cannot_read_password_hashes(database: TestDatabase, world: World) -> None:
    owner = world.a.members["owner"]
    conn = as_app(database, world.a.tenant_id, owner.user_id)
    try:
        with pytest.raises(ProgrammingError):
            conn.execute(text("SELECT password_hash FROM public.users"))
    finally:
        conn.close()


def test_no_context_means_no_rows(database: TestDatabase, world: World) -> None:
    conn = as_app(database, None, None)
    try:
        for table in ("tenants", "tenant_memberships", "users", "audit_events", "user_settings"):
            count = conn.execute(text(f"SELECT count(*) FROM public.{table}")).scalar()
            assert count == 0, table
    finally:
        conn.close()


def test_tenant_b_user_cannot_see_tenant_a_rows(database: TestDatabase, world: World) -> None:
    b_owner = world.b.members["owner"]
    conn = as_app(database, world.b.tenant_id, b_owner.user_id)
    try:
        tenants = conn.execute(text("SELECT id FROM public.tenants")).scalars().all()
        assert tenants == [world.b.tenant_id]
        member_tenants = set(conn.execute(text("SELECT tenant_id FROM public.tenant_memberships")).scalars())
        assert member_tenants == {world.b.tenant_id}
        emails = set(conn.execute(text("SELECT email FROM public.users")).scalars())
        assert emails == {m.email for m in world.b.members.values()}
        a_rows = conn.execute(
            text("SELECT count(*) FROM public.tenant_memberships WHERE tenant_id = :a"), {"a": world.a.tenant_id}
        ).scalar()
        assert a_rows == 0
    finally:
        conn.close()


def test_tenant_b_cannot_update_or_delete_tenant_a_rows(database: TestDatabase, world: World) -> None:
    b_owner = world.b.members["owner"]
    conn = as_app(database, world.b.tenant_id, b_owner.user_id)
    try:
        updated = conn.execute(
            text("UPDATE public.tenant_memberships SET role = 'owner' WHERE tenant_id = :a"), {"a": world.a.tenant_id}
        ).rowcount
        renamed = conn.execute(text("UPDATE public.tenants SET name = 'pwned' WHERE id = :a"), {"a": world.a.tenant_id}).rowcount
        assert updated == 0 and renamed == 0
    finally:
        conn.rollback()
        conn.close()


def test_tenant_b_cannot_insert_rows_for_tenant_a(database: TestDatabase, world: World) -> None:
    b_owner = world.b.members["owner"]
    conn = as_app(database, world.b.tenant_id, b_owner.user_id)
    try:
        with pytest.raises(DBAPIError, match="row-level security"):
            conn.execute(
                text("INSERT INTO public.audit_events (tenant_id, actor_user_id, action) VALUES (:a, :u, 'forged')"),
                {"a": world.a.tenant_id, "u": b_owner.user_id},
            )
    finally:
        conn.rollback()
        conn.close()


def test_cross_tenant_reference_is_rejected_by_composite_keys(database: TestDatabase, world: World) -> None:
    """user_settings(tenant_id, user_id) must reference a membership of the same tenant."""
    a_student = world.a.members["student"]
    conn = as_app(database, world.b.tenant_id, a_student.user_id)
    try:
        with pytest.raises(DBAPIError):
            conn.execute(
                text("INSERT INTO public.user_settings (tenant_id, user_id, settings) VALUES (:b, :u, '{}')"),
                {"b": world.b.tenant_id, "u": a_student.user_id},
            )
    finally:
        conn.rollback()
        conn.close()


def test_user_settings_are_private_to_their_user(database: TestDatabase, world: World) -> None:
    student = world.a.members["student"]
    teacher = world.a.members["teacher"]
    conn = as_app(database, world.a.tenant_id, student.user_id)
    conn.execute(
        text('INSERT INTO public.user_settings (tenant_id, user_id, settings) VALUES (:t, :u, \'{"numerals": "arab"}\')'),
        {"t": world.a.tenant_id, "u": student.user_id},
    )
    conn.commit()
    conn.close()
    other = as_app(database, world.a.tenant_id, teacher.user_id)
    try:
        assert other.execute(text("SELECT count(*) FROM public.user_settings")).scalar() == 0
    finally:
        other.close()


def test_audit_events_are_append_only_for_the_app(database: TestDatabase, world: World) -> None:
    owner = world.a.members["owner"]
    conn = as_app(database, world.a.tenant_id, owner.user_id)
    try:
        conn.execute(
            text("INSERT INTO public.audit_events (tenant_id, actor_user_id, action) VALUES (:t, :u, 'test.event')"),
            {"t": world.a.tenant_id, "u": owner.user_id},
        )
        with pytest.raises(ProgrammingError):
            conn.execute(text("UPDATE public.audit_events SET action = 'x'"))
    finally:
        conn.rollback()
        conn.close()
    conn = as_app(database, world.a.tenant_id, owner.user_id)
    try:
        with pytest.raises(ProgrammingError):
            conn.execute(text("DELETE FROM public.audit_events"))
    finally:
        conn.rollback()
        conn.close()


def test_tenant_context_does_not_leak_across_pooled_connections(database: TestDatabase, world: World) -> None:
    engine = create_engine(database.app_url, pool_size=1, max_overflow=0)
    try:
        owner = world.a.members["owner"]
        with engine.connect() as conn:
            pid = conn.execute(text("SELECT pg_backend_pid()")).scalar()
            conn.commit()  # end the autobegun transaction; the next one carries the context
            with conn.begin():
                conn.execute(text("SELECT set_config('app.tenant_id', :t, true)"), {"t": str(world.a.tenant_id)})
                conn.execute(text("SELECT set_config('app.user_id', :u, true)"), {"u": str(owner.user_id)})
                assert conn.execute(text("SELECT count(*) FROM public.tenants")).scalar() == 1
        with engine.connect() as conn:
            assert conn.execute(text("SELECT pg_backend_pid()")).scalar() == pid  # same pooled connection
            assert conn.execute(text("SELECT public.app_current_tenant()")).scalar() is None
            assert conn.execute(text("SELECT count(*) FROM public.tenants")).scalar() == 0
    finally:
        engine.dispose()


def test_switching_context_switches_visibility(database: TestDatabase, world: World) -> None:
    conn = as_app(database, world.a.tenant_id, world.a.members["owner"].user_id)
    try:
        assert conn.execute(text("SELECT id FROM public.tenants")).scalars().all() == [world.a.tenant_id]
        conn.execute(
            text("SELECT set_config('app.tenant_id', :t, true), set_config('app.user_id', :u, true)"),
            {"t": str(world.b.tenant_id), "u": str(world.b.members["owner"].user_id)},
        )
        assert conn.execute(text("SELECT id FROM public.tenants")).scalars().all() == [world.b.tenant_id]
    finally:
        conn.close()


def test_garbage_context_fails_closed(database: TestDatabase) -> None:
    conn = database.app.connect()
    conn.begin()
    try:
        conn.execute(text("SELECT set_config('app.tenant_id', 'not-a-uuid', true)"))
        with pytest.raises(DBAPIError):
            conn.execute(text("SELECT count(*) FROM public.tenants"))
    finally:
        conn.close()


def test_migrations_refuse_unmarked_databases(database: TestDatabase) -> None:
    url = database.migrator_url.replace(database.name, "postgres")
    with pytest.raises(dbadmin.UnsafeDatabase):
        dbadmin.assert_test_database(url)


def test_random_uuid_tenant_sees_nothing(database: TestDatabase, world: World) -> None:
    conn = as_app(database, uuid.uuid4(), uuid.uuid4())
    try:
        assert conn.execute(text("SELECT count(*) FROM public.tenant_memberships")).scalar() == 0
    finally:
        conn.close()


def test_database_errors_never_carry_bound_parameters(database: TestDatabase) -> None:
    db = Database(database.app_url, pool_size=1)
    try:
        # Division by zero: the server's own message carries no value, so only SQLAlchemy could leak it.
        with pytest.raises(DBAPIError) as caught, db.engine.connect() as conn:
            conn.execute(text("SELECT length(CAST(:v AS text)) / 0"), {"v": "secret-parameter-value"})
        assert "secret-parameter-value" not in str(caught.value)
    finally:
        db.dispose()
