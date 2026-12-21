"""Administrative operations that run as the migration role (CLI and test setup), never inside the API.

Each write to a tenant table runs in a transaction that sets the tenant context,
so row-level security and the audit trail apply here too.
"""

from __future__ import annotations

import json
import uuid
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection, Engine


def _context(conn: Connection, tenant_id: uuid.UUID | None, user_id: uuid.UUID | None = None) -> None:
    conn.execute(
        text("SELECT set_config('app.tenant_id', :t, true), set_config('app.user_id', :u, true)"),
        {"t": str(tenant_id or ""), "u": str(user_id or "")},
    )


def _audit(conn: Connection, tenant_id: uuid.UUID, action: str, target_id: uuid.UUID, details: dict[str, Any]) -> None:
    conn.execute(
        text(
            "INSERT INTO public.audit_events (tenant_id, actor_user_id, action, target_type, target_id, details) "
            "VALUES (:t, NULL, :a, 'membership', :target, CAST(:d AS jsonb))"
        ),
        {"t": tenant_id, "a": action, "target": str(target_id), "d": json.dumps({**details, "via": "admin-cli"})},
    )


def create_tenant(engine: Engine, *, name: str, slug: str) -> uuid.UUID:
    tenant_id = uuid.uuid4()
    with engine.begin() as conn:
        _context(conn, tenant_id)
        conn.execute(
            text("INSERT INTO public.tenants (id, name, slug) VALUES (:id, :n, :s)"), {"id": tenant_id, "n": name, "s": slug}
        )
    return tenant_id


def find_tenant(engine: Engine, slug: str) -> uuid.UUID | None:
    with engine.connect() as conn:
        value = conn.execute(text("SELECT id FROM public.tenants WHERE slug = :s"), {"s": slug}).scalar()
    return value if isinstance(value, uuid.UUID) else None


def create_user(engine: Engine, *, email: str, display_name: str, password_hash: str, locale: str = "ar") -> uuid.UUID:
    user_id = uuid.uuid4()
    with engine.begin() as conn:
        conn.execute(
            text("INSERT INTO public.users (id, email, display_name, password_hash, locale) VALUES (:id, :e, :n, :p, :l)"),
            {"id": user_id, "e": email.strip().lower(), "n": display_name, "p": password_hash, "l": locale},
        )
    return user_id


def find_user(engine: Engine, email: str) -> uuid.UUID | None:
    with engine.connect() as conn:
        value = conn.execute(text("SELECT id FROM public.users WHERE email = :e"), {"e": email.strip().lower()}).scalar()
    return value if isinstance(value, uuid.UUID) else None


def add_membership(engine: Engine, *, tenant_id: uuid.UUID, user_id: uuid.UUID, role: str) -> uuid.UUID:
    membership_id = uuid.uuid4()
    with engine.begin() as conn:
        _context(conn, tenant_id)
        conn.execute(
            text("INSERT INTO public.tenant_memberships (id, tenant_id, user_id, role) VALUES (:id, :t, :u, :r)"),
            {"id": membership_id, "t": tenant_id, "u": user_id, "r": role},
        )
        _audit(conn, tenant_id, "member.created", membership_id, {"role": role})
    return membership_id


def find_membership(engine: Engine, *, tenant_id: uuid.UUID, user_id: uuid.UUID) -> uuid.UUID | None:
    with engine.begin() as conn:
        _context(conn, tenant_id)
        found = conn.execute(
            text("SELECT id FROM public.tenant_memberships WHERE tenant_id = :t AND user_id = :u"),
            {"t": tenant_id, "u": user_id},
        ).scalar()
    return found if isinstance(found, uuid.UUID) else None


def set_membership_status(engine: Engine, *, tenant_id: uuid.UUID, user_id: uuid.UUID, status: str) -> None:
    """Changing a membership bumps its version, which ends the member's sessions in that tenant."""
    with engine.begin() as conn:
        _context(conn, tenant_id)
        membership_id = conn.execute(
            text(
                "UPDATE public.tenant_memberships SET status = :s, version = version + 1, updated_at = now() "
                "WHERE tenant_id = :t AND user_id = :u RETURNING id"
            ),
            {"s": status, "t": tenant_id, "u": user_id},
        ).scalar_one()
        _audit(conn, tenant_id, "member.updated", membership_id, {"status": status})
