"""Rate limiting on a store shared by every API process (a Postgres table behind a definer function)."""

from __future__ import annotations

from sqlalchemy import text

from ascend_api.core.db import Database
from ascend_api.core.errors import AppError


class RateLimiter:
    def __init__(self, db: Database, namespace: str = "") -> None:
        self.db = db
        self.namespace = namespace

    def hit(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int]:
        full_key = f"{self.namespace}:{key}" if self.namespace else key
        with self.db.plain() as session, session.begin():
            row = session.execute(
                text("SELECT allowed, retry_after FROM public.rl_hit(:k, :w, :l)"),
                {"k": full_key[:200], "w": window_seconds, "l": limit},
            ).one()
        return bool(row.allowed), int(row.retry_after)

    def check(self, key: str, limit: int, window_seconds: int) -> None:
        allowed, retry_after = self.hit(key, limit, window_seconds)
        if not allowed:
            raise AppError(
                "rate_limited",
                429,
                {"retry_after": retry_after},
                headers={"Retry-After": str(retry_after)},
                retry_after=retry_after,
            )
