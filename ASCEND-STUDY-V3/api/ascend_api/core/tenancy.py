"""Who is calling, in which tenant, with which permissions; and the tenant-scoped DB session.

Every /api/v1 route declares exactly one of:
  - Depends(public)            no session needed
  - Depends(session_only)      any signed-in user, tenant not required
  - Depends(require(P.X))      signed in, password not pending a change, tenant selected, role grants X
tests/test_rbac_matrix.py fails for a route that declares none.

A session whose password an administrator set (password_change_required) can only read itself, change
the password and sign out (SEC-003); the database refuses it a tenant as well.
"""

from __future__ import annotations

import ipaddress
import uuid
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Annotated, Final

from fastapi import Depends, Request
from sqlalchemy.orm import Session
from starlette.responses import Response

from ascend_api.core.config import IPNetwork, Settings
from ascend_api.core.db import Database
from ascend_api.core.errors import AppError
from ascend_api.core.permissions import PUBLIC, ROLE_PERMISSIONS, SESSION, Permission
from ascend_api.core.security import hash_token
from ascend_api.core.sessions import SessionStore

MAX_TOKEN_LENGTH: Final = 128


@dataclass(frozen=True)
class RequestContext:
    session_id: uuid.UUID
    user_id: uuid.UUID
    tenant_id: uuid.UUID | None
    tenant_name: str | None
    tenant_slug: str | None
    role: str | None
    email: str
    display_name: str
    locale: str
    token: str
    password_change_required: bool = False

    @property
    def permissions(self) -> frozenset[Permission]:
        if self.role is None:
            return frozenset()
        return ROLE_PERMISSIONS.get(self.role, frozenset())


def settings_of(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def _address(value: str) -> ipaddress.IPv4Address | ipaddress.IPv6Address | None:
    try:
        address = ipaddress.ip_address(value.strip())
    except ValueError:
        return None
    if isinstance(address, ipaddress.IPv6Address) and address.ipv4_mapped is not None:
        return address.ipv4_mapped
    return address


def forwarded_client(peer: str, forwarded_for: list[str], trusted: tuple[IPNetwork, ...]) -> str:
    """The client address, believing X-Forwarded-For only as far as trusted proxies vouch for it.

    Every header line is read and joined in order. The walk starts at the peer and moves left while the
    current hop is a trusted proxy; the first untrusted address is the client. A malformed entry stops the
    walk at the last trusted hop (SEC-005).
    """
    current = _address(peer)
    if current is None:
        return peer
    chain = [part for line in forwarded_for for part in line.split(",") if part.strip()]
    for entry in reversed(chain):
        if not any(current in network for network in trusted):
            break
        hop = _address(entry)
        if hop is None:
            break
        current = hop
    return str(current)


def client_ip(request: Request) -> str:
    peer = request.client.host if request.client else ""
    return forwarded_client(peer, request.headers.getlist("x-forwarded-for"), settings_of(request).trusted_networks)


def user_agent(request: Request) -> str:
    return request.headers.get("user-agent", "")[:300]


def clear_session_cookie_header(settings: Settings) -> str:
    secure = "; Secure" if settings.cookie_secure else ""
    return f"{settings.session_cookie_name}=; Max-Age=0; Path=/; HttpOnly; SameSite=lax{secure}"


def set_session_cookie(response: Response, settings: Settings, token: str, max_age: int) -> None:
    response.set_cookie(
        settings.session_cookie_name,
        token,
        max_age=max(max_age, 0),
        path="/",
        secure=settings.cookie_secure,
        httponly=True,
        samesite="lax",
    )


def clear_session_cookie(response: Response, settings: Settings) -> None:
    response.delete_cookie(settings.session_cookie_name, path="/", secure=settings.cookie_secure, httponly=True, samesite="lax")


def set_csrf_cookie(response: Response, settings: Settings, token: str) -> None:
    response.set_cookie(
        settings.csrf_cookie_name,
        token,
        max_age=settings.absolute_seconds,
        path="/",
        secure=settings.cookie_secure,
        httponly=False,
        samesite="strict",
    )


def get_context(request: Request) -> RequestContext:
    settings = settings_of(request)
    token = request.cookies.get(settings.session_cookie_name)
    if not token or len(token) > MAX_TOKEN_LENGTH:
        raise AppError("not_authenticated", 401)
    store: SessionStore = request.app.state.sessions
    resolved = store.resolve(token)
    if resolved is None or resolved.status != "ok" or resolved.session_id is None or resolved.user_id is None:
        # A session that existed and has ended (timed out, or revoked by a password, role or status change)
        # says so, so the device can explain why it was signed out. An unknown token stays not_authenticated.
        ended = resolved is not None and resolved.status in {"expired", "revoked"}
        code = "session_expired" if ended else "not_authenticated"
        raise AppError(code, 401, headers={"Set-Cookie": clear_session_cookie_header(settings)})
    return RequestContext(
        session_id=resolved.session_id,
        user_id=resolved.user_id,
        tenant_id=resolved.tenant_id,
        tenant_name=resolved.tenant_name,
        tenant_slug=resolved.tenant_slug,
        role=resolved.role,
        email=resolved.email or "",
        display_name=resolved.display_name or "",
        locale=resolved.locale or "ar",
        token=token,
        password_change_required=resolved.password_change_required,
    )


class Require:
    """Dependency: signed in, no password change pending, a tenant selected, and the role grants the permission."""

    def __init__(self, permission: Permission) -> None:
        self.__ascend_permission__ = permission

    def __call__(self, ctx: RequestContext = Depends(get_context)) -> RequestContext:
        if ctx.password_change_required:
            raise AppError("password_change_required", 403)
        if ctx.tenant_id is None or ctx.role is None:
            raise AppError("tenant_required", 409)
        if self.__ascend_permission__ not in ctx.permissions:
            raise AppError("forbidden", 403)
        return ctx


def require(permission: Permission) -> Require:
    return Require(permission)


class _SessionOnly:
    __ascend_permission__ = SESSION

    def __call__(self, ctx: RequestContext = Depends(get_context)) -> RequestContext:
        return ctx


class _Public:
    __ascend_permission__ = PUBLIC

    def __call__(self) -> None:
        return None


session_only = _SessionOnly()
public = _Public()

SessionContext = Annotated[RequestContext, Depends(session_only)]


def tenant_db(request: Request, ctx: RequestContext = Depends(get_context)) -> Iterator[Session]:
    """A session whose every transaction acts for this request's signed-in session under row-level security.

    The database derives tenant, user and role from the live session itself (core/db.py), so nothing the
    API passes can widen what the caller sees. Declared with scope="function" so the commit happens before
    the response is sent.
    """
    db: Database = request.app.state.db
    session = db.scoped(hash_token(ctx.token))
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


TenantDB = Annotated[Session, Depends(tenant_db, scope="function")]
