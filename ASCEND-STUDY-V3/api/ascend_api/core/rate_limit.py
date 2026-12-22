"""Rate limiting on a store shared by every API process (a Postgres table behind definer functions)."""

from __future__ import annotations

import ipaddress
from dataclasses import dataclass

from sqlalchemy import TextClause, text

from ascend_api.core.db import Database
from ascend_api.core.errors import AppError

# IPv6 subscribers usually get a whole /64, so one client can change its address within it at will.
IPV6_CLIENT_PREFIX = 64

_HIT = text("SELECT allowed, retry_after, hits FROM public.rl_hit(:k, :w, :l)")
_PEEK = text("SELECT allowed, retry_after, hits FROM public.rl_peek(:k, :w, :l)")


@dataclass(frozen=True)
class Outcome:
    allowed: bool
    retry_after: int
    hits: int


def rate_limited(retry_after: int) -> AppError:
    return AppError(
        "rate_limited",
        429,
        {"retry_after": retry_after},
        headers={"Retry-After": str(retry_after)},
        retry_after=retry_after,
    )


def network_of(address: str) -> str:
    """The unit a client is counted by: its IPv4 address, or the IPv6 /64 its address belongs to."""
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return address
    if isinstance(ip, ipaddress.IPv6Address):
        return str(ipaddress.IPv6Network((ip, IPV6_CLIENT_PREFIX), strict=False))
    return str(ip)


class RateLimiter:
    def __init__(self, db: Database, namespace: str = "") -> None:
        self.db = db
        self.namespace = namespace

    def _key(self, key: str) -> str:
        full_key = f"{self.namespace}:{key}" if self.namespace else key
        return full_key[:200]

    def _outcome(self, statement: TextClause, key: str, limit: int, window_seconds: int) -> Outcome:
        with self.db.plain() as session, session.begin():
            row = session.execute(statement, {"k": self._key(key), "w": window_seconds, "l": limit}).one()
        return Outcome(bool(row.allowed), int(row.retry_after), int(row.hits))

    def hit(self, key: str, limit: int, window_seconds: int) -> Outcome:
        """Count one event; allowed while the window holds at most `limit` events."""
        return self._outcome(_HIT, key, limit, window_seconds)

    def peek(self, key: str, limit: int, window_seconds: int) -> Outcome:
        """Read without counting; allowed while the window holds fewer than `limit` events."""
        return self._outcome(_PEEK, key, limit, window_seconds)

    def reset(self, key: str) -> None:
        with self.db.plain() as session, session.begin():
            session.execute(text("SELECT public.rl_reset(:k)"), {"k": self._key(key)})

    def check(self, key: str, limit: int, window_seconds: int) -> None:
        outcome = self.hit(key, limit, window_seconds)
        if not outcome.allowed:
            raise rate_limited(outcome.retry_after)
