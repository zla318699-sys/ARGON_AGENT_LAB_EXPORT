"""Safety of the database admin tools.

SEC-014: the server must say it is the throwaway test cluster before any role is touched, and the runtime
roles must not inherit privileges from other roles.
SEC-013: libpq options in the URL (TLS) are kept, and the admin password is only ever sent through SCRAM.
"""

from __future__ import annotations

import os
from typing import Any

import psycopg
import pytest

from ascend_api import dbadmin
from tests.conftest import TestDatabase

ADMIN_URL = os.environ.get("ASCEND_TEST_ADMIN_URL", "")


def with_query(url: str, query: str) -> str:
    return url + ("&" if "?" in url else "?") + query


def test_the_test_cluster_carries_the_server_marker() -> None:
    dbadmin.assert_test_cluster(ADMIN_URL)


def test_a_server_without_the_marker_is_refused() -> None:
    with pytest.raises(dbadmin.UnsafeDatabase, match="marker"):
        dbadmin.assert_test_cluster(ADMIN_URL, marker="ascend.not_a_test_cluster")


def test_the_bootstrap_checks_the_server_before_touching_any_role(monkeypatch: pytest.MonkeyPatch) -> None:
    touched: list[Any] = []

    def refuse(url: str, marker: str = "") -> None:
        raise dbadmin.UnsafeDatabase("no marker")

    monkeypatch.setattr(dbadmin, "assert_test_cluster", refuse)
    monkeypatch.setattr(dbadmin, "_ensure_role", lambda *args: touched.append(args))
    with pytest.raises(dbadmin.UnsafeDatabase):
        dbadmin.bootstrap(ADMIN_URL, "ascend_test_never_made", migrator_password="x", app_password="y", test_marker=True)
    assert touched == []


def test_the_bootstrap_refuses_a_runtime_role_that_belongs_to_another_role(database: TestDatabase) -> None:
    # ALTER ROLE keeps memberships: pg_read_all_data would bypass every grant the migrations give.
    with dbadmin.connect(database.admin_url) as conn:
        conn.execute("GRANT pg_read_all_data TO ascend_app")
    try:
        with pytest.raises(dbadmin.UnsafeDatabase, match="belong"):
            dbadmin.bootstrap(
                database.admin_url, "ascend_test_never_made", migrator_password="x", app_password="y", test_marker=True
            )
    finally:
        with dbadmin.connect(database.admin_url) as conn:
            conn.execute("REVOKE pg_read_all_data FROM ascend_app")


def test_runtime_roles_belong_to_no_other_role(database: TestDatabase) -> None:
    with dbadmin.connect(database.admin_url) as conn:
        rows = conn.execute(
            "SELECT r.rolname, g.rolname FROM pg_auth_members m"
            " JOIN pg_roles r ON r.oid = m.member JOIN pg_roles g ON g.oid = m.roleid"
            " WHERE r.rolname IN ('ascend_app', 'ascend_migrator')"
        ).fetchall()
    assert rows == []


def test_tls_settings_in_the_url_reach_libpq() -> None:
    # The test server has no TLS. If sslmode=require were dropped, this would quietly connect in plaintext.
    with pytest.raises(psycopg.OperationalError, match="SSL"):
        dbadmin.connect(with_query(ADMIN_URL, "sslmode=require"))


def test_the_admin_password_is_only_sent_through_scram() -> None:
    # A URL cannot relax this to cleartext password authentication.
    with dbadmin.connect(with_query(ADMIN_URL, "require_auth=password")) as conn:
        assert conn.info.get_parameters().get("require_auth") == "scram-sha-256"
