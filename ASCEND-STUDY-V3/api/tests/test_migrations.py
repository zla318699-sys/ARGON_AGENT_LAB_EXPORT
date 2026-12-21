"""Migrations: they upgrade, downgrade and upgrade again on a second throwaway database, and refuse unmarked ones."""

from __future__ import annotations

import secrets

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

from ascend_api import dbadmin
from tests.conftest import TestDatabase


def test_round_trip_on_a_fresh_marked_database(database: TestDatabase) -> None:
    name = f"ascend_test_{secrets.token_hex(4)}"
    migrator = make_url(database.migrator_url)
    app = make_url(database.app_url)
    dbadmin.bootstrap(
        database.admin_url, name, migrator_password=migrator.password or "", app_password=app.password or "", test_marker=True
    )
    url = migrator.set(database=name).render_as_string(hide_password=False)
    try:
        dbadmin.upgrade(url)
        dbadmin.downgrade(url, "base")
        engine = create_engine(url)
        try:
            with engine.connect() as conn:
                left = conn.execute(
                    text("SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'alembic_version'")
                ).scalar()
                funcs = conn.execute(
                    text(
                        "SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'"
                    )
                ).scalar()
        finally:
            engine.dispose()
        assert left == 0 and funcs == 0
        dbadmin.upgrade(url)
    finally:
        dbadmin.drop_test_database(database.admin_url, name)


def test_downgrade_refuses_a_database_without_the_marker(database: TestDatabase) -> None:
    with pytest.raises(dbadmin.UnsafeDatabase):
        dbadmin.downgrade(database.migrator_url.replace(database.name, "ascend_production"), "base")


def test_bootstrap_refuses_to_reuse_an_existing_database(database: TestDatabase) -> None:
    migrator = make_url(database.migrator_url)
    app = make_url(database.app_url)
    with pytest.raises(dbadmin.UnsafeDatabase):
        dbadmin.bootstrap(
            database.admin_url,
            database.name,
            migrator_password=migrator.password or "",
            app_password=app.password or "",
            test_marker=True,
        )
