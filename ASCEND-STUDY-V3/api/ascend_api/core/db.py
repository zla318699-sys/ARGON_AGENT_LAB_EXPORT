"""Engines, sessions and the per-transaction tenant context used by row-level security.

Every transaction a tenant-scoped Session opens starts with
set_config('app.tenant_id', ..., true) and set_config('app.user_id', ..., true).
The third argument makes the setting local to the transaction, so a pooled
connection never carries one request's tenant into the next.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any, ClassVar

from sqlalchemy import DateTime, create_engine, event, text
from sqlalchemy.engine import Connection, Engine
from sqlalchemy.orm import DeclarativeBase, Session, SessionTransaction, sessionmaker

_CONTEXT_KEY = "ascend_tenant_context"


class Base(DeclarativeBase):
    type_annotation_map: ClassVar[dict[Any, Any]] = {datetime: DateTime(timezone=True)}


def utcnow() -> datetime:
    return datetime.now(UTC)


def normalize_url(url: str) -> str:
    """Always use the psycopg 3 driver, whichever form the URL was written in."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


class Database:
    def __init__(self, url: str, pool_size: int = 10) -> None:
        # hide_parameters: a failing statement's bound values (emails, names, hashes) never reach messages or logs.
        self.engine: Engine = create_engine(
            normalize_url(url), pool_size=pool_size, max_overflow=10, pool_pre_ping=True, hide_parameters=True
        )
        self._factory = sessionmaker(self.engine, expire_on_commit=False)

    def plain(self) -> Session:
        """A session without tenant context: it can only call the narrow SECURITY DEFINER functions."""
        return self._factory()

    def scoped(self, tenant_id: uuid.UUID | None, user_id: uuid.UUID | None) -> Session:
        session = self._factory()
        session.info[_CONTEXT_KEY] = (str(tenant_id or ""), str(user_id or ""))
        return session

    def dispose(self) -> None:
        self.engine.dispose()


@event.listens_for(Session, "after_begin")
def _apply_tenant_context(session: Session, transaction: SessionTransaction, connection: Connection) -> None:
    context: Any = session.info.get(_CONTEXT_KEY)
    if context is not None:
        connection.execute(
            text("SELECT set_config('app.tenant_id', :t, true), set_config('app.user_id', :u, true)"),
            {"t": context[0], "u": context[1]},
        )
