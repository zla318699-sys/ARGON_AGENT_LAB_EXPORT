"""Append-only audit events inside the current tenant (the app role may insert and read, never change)."""

from __future__ import annotations

import json
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from ascend_api.core.tenancy import RequestContext

_SECRET_KEYS = ("password", "token", "secret", "hash", "cookie")


def _clean(details: dict[str, Any]) -> dict[str, Any]:
    return {k: ("[REDACTED]" if any(s in k.lower() for s in _SECRET_KEYS) else v) for k, v in details.items()}


def record(
    session: Session,
    ctx: RequestContext,
    action: str,
    *,
    target_type: str | None = None,
    target_id: object | None = None,
    details: dict[str, Any] | None = None,
) -> None:
    session.execute(
        text(
            "INSERT INTO public.audit_events (tenant_id, actor_user_id, action, target_type, target_id, details) "
            "VALUES (:tenant, :actor, :action, :target_type, :target_id, CAST(:details AS jsonb))"
        ),
        {
            "tenant": ctx.tenant_id,
            "actor": ctx.user_id,
            "action": action,
            "target_type": target_type,
            "target_id": None if target_id is None else str(target_id),
            "details": json.dumps(_clean(details or {}), ensure_ascii=False, default=str),
        },
    )
