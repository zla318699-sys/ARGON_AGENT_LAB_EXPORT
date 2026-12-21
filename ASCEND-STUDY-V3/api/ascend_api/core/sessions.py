"""Server-side sessions. The browser holds a random token; Postgres holds only its SHA-256.

All access goes through narrow SECURITY DEFINER functions: the application role has
no privileges on the sessions table itself.
"""

from __future__ import annotations

import ipaddress
import json
import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from sqlalchemy import text

from ascend_api.core.db import Database
from ascend_api.core.security import email_fingerprint, hash_token, new_token


@dataclass(frozen=True)
class Credentials:
    user_id: uuid.UUID
    password_hash: str
    status: str
    auth_version: int


@dataclass(frozen=True)
class MembershipChoice:
    tenant_id: uuid.UUID
    tenant_name: str
    tenant_slug: str
    role: str


@dataclass(frozen=True)
class Resolved:
    status: str
    session_id: uuid.UUID | None = None
    user_id: uuid.UUID | None = None
    tenant_id: uuid.UUID | None = None
    tenant_name: str | None = None
    tenant_slug: str | None = None
    role: str | None = None
    email: str | None = None
    display_name: str | None = None
    locale: str | None = None
    idle_expires_at: datetime | None = None
    absolute_expires_at: datetime | None = None


def inet(value: str | None) -> str | None:
    if not value:
        return None
    try:
        return str(ipaddress.ip_address(value))
    except ValueError:
        return None


class SessionStore:
    def __init__(self, db: Database, idle_seconds: int, absolute_seconds: int, fingerprint_key: bytes) -> None:
        self.db = db
        self.idle = idle_seconds
        self.absolute = absolute_seconds
        self.fingerprint_key = fingerprint_key

    def _call(self, sql: str, params: dict[str, Any]) -> Any:
        with self.db.plain() as session, session.begin():
            return session.execute(text(sql), params).all()

    def lookup_credentials(self, email: str) -> Credentials | None:
        rows = self._call("SELECT * FROM public.auth_lookup_credentials(:e)", {"e": email})
        if not rows:
            return None
        r = rows[0]
        return Credentials(r.user_id, r.password_hash, r.status, r.auth_version)

    def create(self, user_id: uuid.UUID, auth_version: int, user_agent: str, ip: str | None) -> str | None:
        token = new_token()
        rows = self._call(
            "SELECT public.auth_create_session(:h, :u, :v, :idle, :abs, :ua, CAST(:ip AS inet)) AS id",
            {
                "h": hash_token(token),
                "u": user_id,
                "v": auth_version,
                "idle": self.idle,
                "abs": self.absolute,
                "ua": user_agent[:300],
                "ip": inet(ip),
            },
        )
        return token if rows and rows[0].id else None

    def memberships(self, token: str) -> list[MembershipChoice]:
        rows = self._call("SELECT * FROM public.auth_session_memberships(:h)", {"h": hash_token(token)})
        return [MembershipChoice(r.tenant_id, r.tenant_name, r.tenant_slug, r.role) for r in rows]

    def select_tenant(self, token: str, tenant_id: uuid.UUID) -> str | None:
        fresh = new_token()
        rows = self._call(
            "SELECT public.auth_select_tenant(:old, :new, :t, :idle) AS id",
            {"old": hash_token(token), "new": hash_token(fresh), "t": tenant_id, "idle": self.idle},
        )
        return fresh if rows and rows[0].id else None

    def resolve(self, token: str) -> Resolved | None:
        rows = self._call("SELECT * FROM public.auth_resolve_session(:h, :idle)", {"h": hash_token(token), "idle": self.idle})
        if not rows:
            return None
        r = rows[0]
        return Resolved(
            r.status,
            r.session_id,
            r.user_id,
            r.tenant_id,
            r.tenant_name,
            r.tenant_slug,
            r.role,
            r.email,
            r.display_name,
            r.locale,
            r.idle_expires_at,
            r.absolute_expires_at,
        )

    def revoke(self, token: str) -> None:
        self._call("SELECT public.auth_revoke_session(:h)", {"h": hash_token(token)})

    def set_password(self, token: str, new_hash: str) -> str | None:
        fresh = new_token()
        rows = self._call(
            "SELECT public.auth_set_password(:h, :p, :n, :idle) AS id",
            {"h": hash_token(token), "p": new_hash, "n": hash_token(fresh), "idle": self.idle},
        )
        return fresh if rows and rows[0].id else None

    def record_event(
        self,
        kind: str,
        *,
        user_id: uuid.UUID | None = None,
        email: str | None = None,
        ip: str | None = None,
        user_agent: str = "",
        detail: dict[str, Any] | None = None,
    ) -> None:
        self._call(
            "SELECT public.auth_record_event(:k, :u, :e, CAST(:ip AS inet), :ua, CAST(:d AS jsonb))",
            {
                "k": kind,
                "u": user_id,
                "e": email_fingerprint(email, self.fingerprint_key) if email else None,
                "ip": inet(ip),
                "ua": user_agent[:300],
                "d": json.dumps(detail or {}),
            },
        )
