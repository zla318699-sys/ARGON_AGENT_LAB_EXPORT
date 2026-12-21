"""Demo seed: two synthetic tenants, every role, one shared member, idempotent."""

from __future__ import annotations

from typing import Any

from sqlalchemy import text

from ascend_api import seed
from ascend_api.core.security import Passwords
from tests.conftest import Api, TestDatabase

DEMO_PASSWORD = "demo-password-for-tests-only"


def memberships(database: TestDatabase) -> dict[str, set[tuple[str, str]]]:
    """email -> {(tenant slug, role)} for every demo account."""
    with database.migrator.connect() as conn:
        rows = conn.execute(
            text(
                "SELECT u.email, t.slug, m.role FROM public.tenant_memberships m "
                "JOIN public.users u ON u.id = m.user_id JOIN public.tenants t ON t.id = m.tenant_id "
                "WHERE starts_with(t.slug, 'ascend-demo')"
            )
        ).all()
    found: dict[str, set[tuple[str, str]]] = {}
    for email, slug, role in rows:
        found.setdefault(email, set()).add((slug, role))
    return found


def test_seed_creates_two_tenants_with_every_role(database: TestDatabase, passwords: Passwords) -> None:
    seed.seed_identity(database.migrator, passwords, DEMO_PASSWORD)
    found = memberships(database)
    by_tenant: dict[str, set[str]] = {}
    for pairs in found.values():
        for slug, role in pairs:
            by_tenant.setdefault(slug, set()).add(role)
    assert set(by_tenant) == {seed.DEMO_TENANT_SLUG, seed.SECOND_TENANT_SLUG}
    assert by_tenant[seed.DEMO_TENANT_SLUG] == {"owner", "institution_admin", "teacher", "student"}
    assert {"owner", "student"} <= by_tenant[seed.SECOND_TENANT_SLUG]


def test_seed_has_one_account_in_both_tenants(database: TestDatabase, passwords: Passwords, app: Any) -> None:
    seed.seed_identity(database.migrator, passwords, DEMO_PASSWORD)
    shared = [email for email, pairs in memberships(database).items() if len({slug for slug, _ in pairs}) == 2]
    assert shared == [seed.SHARED_ACCOUNT_EMAIL]
    response = Api(app).login(seed.SHARED_ACCOUNT_EMAIL, DEMO_PASSWORD)
    assert response.status_code == 200
    body = response.json()
    assert body["tenant"] is None
    assert len(body["memberships"]) == 2


def test_seed_is_idempotent(database: TestDatabase, passwords: Passwords) -> None:
    seed.seed_identity(database.migrator, passwords, DEMO_PASSWORD)
    before = memberships(database)
    created, _ = seed.seed_identity(database.migrator, passwords, DEMO_PASSWORD)
    assert created is False
    assert memberships(database) == before


def test_seed_uses_only_reserved_demo_addresses(database: TestDatabase, passwords: Passwords) -> None:
    _, emails = seed.seed_identity(database.migrator, passwords, DEMO_PASSWORD)
    assert emails
    assert all(email.endswith("@" + seed.DEMO_EMAIL_DOMAIN) for email in emails)
    assert seed.DEMO_EMAIL_DOMAIN.endswith(".invalid")
