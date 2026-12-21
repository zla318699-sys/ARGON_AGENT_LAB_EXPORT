"""Synthetic demo data. Every account and every piece of content here is invented.

The demo password comes from ASCEND_DEMO_PASSWORD (environment only); nothing
secret is stored in this file or printed.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.engine import Engine

from ascend_api import admin
from ascend_api.core.security import Passwords

DEMO_EMAIL_DOMAIN = "demo.ascend.invalid"  # .invalid can never be a real mailbox (RFC 2606)
DEMO_TENANT_SLUG = "ascend-demo"
DEMO_TENANT_NAME = "معهد أسند التجريبي"
SECOND_TENANT_SLUG = "ascend-demo-2"
SECOND_TENANT_NAME = "أكاديمية المسار التجريبية"
# The teacher works in both demo tenants, so signing in as them shows the tenant chooser.
SHARED_ACCOUNT_EMAIL = f"teacher@{DEMO_EMAIL_DOMAIN}"


@dataclass(frozen=True)
class DemoAccount:
    role: str
    email: str
    display_name: str


@dataclass(frozen=True)
class DemoTenant:
    slug: str
    name: str
    accounts: tuple[DemoAccount, ...]


DEMO_TENANTS = (
    DemoTenant(
        DEMO_TENANT_SLUG,
        DEMO_TENANT_NAME,
        (
            DemoAccount("owner", f"owner@{DEMO_EMAIL_DOMAIN}", "مالك تجريبي"),
            DemoAccount("institution_admin", f"admin@{DEMO_EMAIL_DOMAIN}", "مدير تجريبي"),
            DemoAccount("teacher", SHARED_ACCOUNT_EMAIL, "معلم تجريبي"),
            DemoAccount("student", f"student@{DEMO_EMAIL_DOMAIN}", "طالب تجريبي"),
        ),
    ),
    DemoTenant(
        SECOND_TENANT_SLUG,
        SECOND_TENANT_NAME,
        (
            DemoAccount("owner", f"owner2@{DEMO_EMAIL_DOMAIN}", "مالك المسار التجريبي"),
            DemoAccount("teacher", SHARED_ACCOUNT_EMAIL, "معلم تجريبي"),
            DemoAccount("student", f"student2@{DEMO_EMAIL_DOMAIN}", "طالب المسار التجريبي"),
        ),
    ),
)
DEMO_ACCOUNTS = DEMO_TENANTS[0].accounts


def seed_identity(engine: Engine, passwords: Passwords, demo_password: str) -> tuple[bool, list[str]]:
    """Create both demo tenants and their accounts. Idempotent: existing rows are left alone."""
    created = False
    emails: list[str] = []
    hashed = passwords.hash(demo_password)
    for tenant in DEMO_TENANTS:
        tenant_id = admin.find_tenant(engine, tenant.slug)
        if tenant_id is None:
            tenant_id = admin.create_tenant(engine, name=tenant.name, slug=tenant.slug)
            created = True
        for account in tenant.accounts:
            user_id = admin.find_user(engine, account.email)
            if user_id is None:
                user_id = admin.create_user(engine, email=account.email, display_name=account.display_name, password_hash=hashed)
                created = True
            if admin.find_membership(engine, tenant_id=tenant_id, user_id=user_id) is None:
                admin.add_membership(engine, tenant_id=tenant_id, user_id=user_id, role=account.role)
                created = True
            if account.email not in emails:
                emails.append(account.email)
    return created, emails
