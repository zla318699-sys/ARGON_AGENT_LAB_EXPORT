"""Synthetic demo data. Every account and every piece of content here is invented.

The demo password comes from ASCEND_DEMO_PASSWORD (environment only); nothing
secret is stored in this file or printed.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.engine import Engine

from ascend_api import admin
from ascend_api.core.security import Passwords

DEMO_TENANT_SLUG = "ascend-demo"
DEMO_TENANT_NAME = "معهد أسند التجريبي"
DEMO_EMAIL_DOMAIN = "demo.ascend.invalid"  # .invalid can never be a real mailbox (RFC 2606)


@dataclass(frozen=True)
class DemoAccount:
    role: str
    email: str
    display_name: str


DEMO_ACCOUNTS = (
    DemoAccount("owner", f"owner@{DEMO_EMAIL_DOMAIN}", "مالك تجريبي"),
    DemoAccount("institution_admin", f"admin@{DEMO_EMAIL_DOMAIN}", "مدير تجريبي"),
    DemoAccount("teacher", f"teacher@{DEMO_EMAIL_DOMAIN}", "معلم تجريبي"),
    DemoAccount("student", f"student@{DEMO_EMAIL_DOMAIN}", "طالب تجريبي"),
)


def seed_identity(engine: Engine, passwords: Passwords, demo_password: str) -> tuple[bool, list[str]]:
    """Create the demo tenant and its four accounts. Idempotent: existing rows are left alone."""
    created = False
    tenant_id = admin.find_tenant(engine, DEMO_TENANT_SLUG)
    if tenant_id is None:
        tenant_id = admin.create_tenant(engine, name=DEMO_TENANT_NAME, slug=DEMO_TENANT_SLUG)
        created = True
    emails = []
    hashed = passwords.hash(demo_password)
    for account in DEMO_ACCOUNTS:
        user_id = admin.find_user(engine, account.email)
        if user_id is None:
            user_id = admin.create_user(engine, email=account.email, display_name=account.display_name, password_hash=hashed)
            admin.add_membership(engine, tenant_id=tenant_id, user_id=user_id, role=account.role)
            created = True
        emails.append(account.email)
    return created, emails
