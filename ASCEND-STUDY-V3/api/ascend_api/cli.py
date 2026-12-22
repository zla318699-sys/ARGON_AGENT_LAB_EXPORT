"""Local administration CLI. Passwords come from a hidden prompt (or, for scripted setup, an
environment variable), never from command-line arguments or shell history.

    python -m ascend_api.cli migrate
    python -m ascend_api.cli create-owner --tenant-name "..." --tenant-slug my-institute --email me@example.com --name "..."
    python -m ascend_api.cli seed-demo
    python -m ascend_api.cli bootstrap-db --database ascend
"""

from __future__ import annotations

import argparse
import getpass
import os
import sys
from collections.abc import Sequence

from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError

from ascend_api import admin, dbadmin, seed
from ascend_api.core.config import Settings
from ascend_api.core.db import normalize_url
from ascend_api.core.security import Passwords

MIN_PASSWORD = 12


def _say(message: str) -> None:
    print(message)


def _fail(message: str, code: int = 1) -> int:
    print(message, file=sys.stderr)
    return code


def _settings() -> Settings | None:
    """The same settings the server would load; a configuration problem is explained, not raised."""
    try:
        return Settings()
    except ValidationError as error:
        for problem in error.errors():
            _fail(str(problem.get("msg", "invalid configuration")).removeprefix("Value error, "))
        return None


def _migration_engine() -> Engine | None:
    url = os.environ.get("ASCEND_MIGRATION_DATABASE_URL")
    return create_engine(normalize_url(url)) if url else None


def _prompt_new_password(label: str) -> str | None:
    first = getpass.getpass(f"{label}: ")
    second = getpass.getpass(f"{label} (مرة أخرى): ")
    if first != second:
        _fail("كلمتا المرور غير متطابقتين.")
        return None
    if len(first) < MIN_PASSWORD:
        _fail(f"كلمة المرور قصيرة: {MIN_PASSWORD} حرفًا على الأقل.")
        return None
    return first


def _secret(env_name: str, label: str) -> str | None:
    value = os.environ.get(env_name)
    if value:
        return value if len(value) >= MIN_PASSWORD else None
    return _prompt_new_password(label)


def create_owner(args: argparse.Namespace) -> int:
    settings = _settings()
    if settings is None:
        return 2
    engine = _migration_engine()
    if engine is None:
        return _fail("اضبط ASCEND_MIGRATION_DATABASE_URL أولًا.", 2)
    password = _prompt_new_password("كلمة مرور المالك")
    if password is None:
        engine.dispose()
        return 1
    passwords = Passwords(settings.argon2_profile)
    try:
        tenant_id = admin.create_tenant(engine, name=args.tenant_name, slug=args.tenant_slug)
        user_id = admin.create_user(engine, email=args.email, display_name=args.name, password_hash=passwords.hash(password))
        admin.add_membership(engine, tenant_id=tenant_id, user_id=user_id, role="owner")
    except IntegrityError:
        return _fail("تعذّر الإنشاء: المعرّف المختصر أو البريد مستخدم من قبل، أو البيانات غير صالحة.")
    finally:
        engine.dispose()
    _say("تم إنشاء المعهد والمالك. سجّل الدخول من الواجهة.")
    return 0


def seed_demo(_: argparse.Namespace) -> int:
    # Demo accounts share one password at predictable addresses: never in production. An unset
    # ASCEND_ENV means production, so development and test must say so.
    env = os.environ.get("ASCEND_ENV", "production")
    if env not in {"development", "test"}:
        return _fail(f"seed-demo لا يعمل في بيئة {env}. اضبط ASCEND_ENV=development أو test (production مرفوضة).", 2)
    settings = _settings()
    if settings is None:
        return 2
    demo_password = os.environ.get("ASCEND_DEMO_PASSWORD", "")
    if len(demo_password) < MIN_PASSWORD:
        return _fail(f"اضبط ASCEND_DEMO_PASSWORD ({MIN_PASSWORD} حرفًا على الأقل) لحسابات العرض التجريبية.", 2)
    engine = _migration_engine()
    if engine is None:
        return _fail("اضبط ASCEND_MIGRATION_DATABASE_URL أولًا.", 2)
    try:
        created, emails = seed.seed_identity(engine, Passwords(settings.argon2_profile), demo_password)
    finally:
        engine.dispose()
    _say("بيانات تجريبية جاهزة." if created else "البيانات التجريبية موجودة من قبل.")
    for email in emails:
        _say(f"  {email}")
    return 0


def migrate(_: argparse.Namespace) -> int:
    url = os.environ.get("ASCEND_MIGRATION_DATABASE_URL")
    if not url:
        return _fail("اضبط ASCEND_MIGRATION_DATABASE_URL أولًا.", 2)
    dbadmin.upgrade(url)
    _say("تم تحديث قاعدة البيانات إلى آخر إصدار.")
    return 0


def bootstrap_db(args: argparse.Namespace) -> int:
    admin_url = os.environ.get("ASCEND_BOOTSTRAP_ADMIN_URL")
    if not admin_url:
        return _fail("اضبط ASCEND_BOOTSTRAP_ADMIN_URL (حساب مدير PostgreSQL المحلي) أولًا.", 2)
    migrator_password = _secret("ASCEND_MIGRATOR_PASSWORD", "كلمة مرور دور الترحيل ascend_migrator")
    app_password = _secret("ASCEND_APP_PASSWORD", "كلمة مرور دور التطبيق ascend_app")
    if not migrator_password or not app_password:
        return _fail("كلمات المرور مطلوبة (12 حرفًا على الأقل).")
    dbadmin.bootstrap(admin_url, args.database, migrator_password=migrator_password, app_password=app_password)
    _say(f"تم إنشاء قاعدة {args.database} والدورين ascend_migrator و ascend_app.")
    return 0


def add_membership(args: argparse.Namespace) -> int:
    engine = _migration_engine()
    if engine is None:
        return _fail("اضبط ASCEND_MIGRATION_DATABASE_URL أولًا.", 2)
    try:
        tenant_id = admin.find_tenant(engine, args.tenant_slug)
        user_id = admin.find_user(engine, args.email)
        if tenant_id is None or user_id is None:
            return _fail("المعهد أو المستخدم غير موجود.")
        if admin.password_must_change(engine, user_id):
            # SEC-003: whoever knows the administrator's password could otherwise use it in the new institution.
            return _fail(
                "هذا الحساب ما زال على كلمة المرور التي حددها المسؤول. سجّل الدخول به وغيّر كلمة المرور أولًا، ثم أضف العضوية."
            )
        admin.add_membership(engine, tenant_id=tenant_id, user_id=user_id, role=args.role)
    except IntegrityError:
        return _fail("العضوية موجودة من قبل.")
    finally:
        engine.dispose()
    _say("تمت إضافة العضوية.")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="ascend-admin", description="ASCEND STUDY local administration")
    sub = parser.add_subparsers(dest="command", required=True)

    owner = sub.add_parser("create-owner", help="create an institution and its first owner (hidden password prompt)")
    owner.add_argument("--tenant-name", required=True)
    owner.add_argument("--tenant-slug", required=True)
    owner.add_argument("--email", required=True)
    owner.add_argument("--name", required=True)
    owner.set_defaults(handler=create_owner)

    sub.add_parser("seed-demo", help="create synthetic demo accounts (password from ASCEND_DEMO_PASSWORD)").set_defaults(
        handler=seed_demo
    )
    sub.add_parser("migrate", help="apply database migrations").set_defaults(handler=migrate)

    boot = sub.add_parser("bootstrap-db", help="create roles and the database on a local PostgreSQL")
    boot.add_argument("--database", default="ascend")
    boot.set_defaults(handler=bootstrap_db)

    member = sub.add_parser("add-membership", help="give an existing user a role in an institution")
    member.add_argument("--tenant-slug", required=True)
    member.add_argument("--email", required=True)
    member.add_argument("--role", required=True, choices=["owner", "institution_admin", "teacher", "student"])
    member.set_defaults(handler=add_membership)
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    code: int = args.handler(args)
    return code


if __name__ == "__main__":
    raise SystemExit(main())
