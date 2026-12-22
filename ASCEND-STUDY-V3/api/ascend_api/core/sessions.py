"""Server-side sessions. The browser holds a random token; Postgres holds only its SHA-256.

All access goes through narrow SECURITY DEFINER functions: the application role has no privileges on the
sessions table, never reads a password hash, and cannot open a session without a proof of the password
(core/security.py explains challenges and proofs; migration 0002 defines the functions).
"""

from __future__ import annotations

import ipaddress
import json
import uuid
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from sqlalchemy import text

from ascend_api.core.db import Database
from ascend_api.core.security import email_fingerprint, hash_token, new_token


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
    password_change_required: bool = False


@dataclass(frozen=True)
class LoginOutcome:
    """status: ok (token is the new session), invalid, locked (retry_after seconds) or no_membership."""

    status: str
    user_id: uuid.UUID | None
    retry_after: int
    token: str | None


@dataclass(frozen=True)
class PasswordChangeOutcome:
    """status: ok (token replaces every session of the user), invalid, locked or no_session."""

    status: str
    retry_after: int
    token: str | None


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

    def _fingerprint(self, email: str | None) -> bytes | None:
        return email_fingerprint(email, self.fingerprint_key) if email else None

    # --- sign-in and passwords ---------------------------------------------------------------

    def login_challenge(self, email: str, parameters: Mapping[str, int]) -> str:
        """The stored hash's parameters and salt, or a stable made-up challenge for an unknown address."""
        rows = self._call(
            "SELECT public.auth_login_challenge(:e, :m, :t, :p) AS challenge",
            {"e": email, "m": parameters["memory_cost"], "t": parameters["time_cost"], "p": parameters["parallelism"]},
        )
        return str(rows[0].challenge)

    def login(self, email: str, proof: str, user_agent: str, ip: str | None) -> LoginOutcome:
        """Open a session if the proof matches. The database counts failed proofs and logs the attempt."""
        token = new_token()
        row = self._call(
            "SELECT status, user_id, retry_after FROM public.auth_login(:e, :proof, :h, :idle, :abs, :f, CAST(:ip AS inet), :ua)",
            {
                "e": email,
                "proof": proof,
                "h": hash_token(token),
                "idle": self.idle,
                "abs": self.absolute,
                "f": self._fingerprint(email),
                "ip": inet(ip),
                "ua": user_agent[:300],
            },
        )[0]
        return LoginOutcome(row.status, row.user_id, int(row.retry_after or 0), token if row.status == "ok" else None)

    def password_challenge(self, token: str) -> str | None:
        rows = self._call("SELECT public.auth_password_challenge(:h) AS challenge", {"h": hash_token(token)})
        return str(rows[0].challenge) if rows and rows[0].challenge else None

    def change_password(self, token: str, proof: str, new_hash: str, user_agent: str, ip: str | None) -> PasswordChangeOutcome:
        """Replace the password if the proof of the current one matches; every session of the user ends."""
        fresh = new_token()
        row = self._call(
            "SELECT status, retry_after FROM public.auth_change_password(:h, :proof, :new, :n, :idle, CAST(:ip AS inet), :ua)",
            {
                "h": hash_token(token),
                "proof": proof,
                "new": new_hash,
                "n": hash_token(fresh),
                "idle": self.idle,
                "ip": inet(ip),
                "ua": user_agent[:300],
            },
        )[0]
        return PasswordChangeOutcome(row.status, int(row.retry_after or 0), fresh if row.status == "ok" else None)

    def upgrade_hash(self, token: str, proof: str, new_hash: str) -> bool:
        """Store a hash with the current parameters; the proof shows the caller knows the password (SEC-019)."""
        rows = self._call(
            "SELECT public.auth_upgrade_hash(:h, :proof, :new) AS upgraded",
            {"h": hash_token(token), "proof": proof, "new": new_hash},
        )
        return bool(rows[0].upgraded)

    # --- sessions ------------------------------------------------------------------------------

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
            bool(r.password_change_required),
        )

    def revoke(self, token: str) -> None:
        self._call("SELECT public.auth_revoke_session(:h)", {"h": hash_token(token)})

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
        """Log what only the API sees: logout, tenant_selected and rate_limited. Sign-in and password
        events are written by the database functions themselves."""
        self._call(
            "SELECT public.auth_record_event(:k, :u, :e, CAST(:ip AS inet), :ua, CAST(:d AS jsonb))",
            {
                "k": kind,
                "u": user_id,
                "e": self._fingerprint(email),
                "ip": inet(ip),
                "ua": user_agent[:300],
                "d": json.dumps(detail or {}),
            },
        )
