"""HTTP routes for sign-in, sessions, tenant, members, audit and personal settings."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response

from ascend_api.core.config import Settings
from ascend_api.core.errors import AppError
from ascend_api.core.pagination import Page, Paging
from ascend_api.core.permissions import Permission, Role, permissions_for
from ascend_api.core.rate_limit import RateLimiter
from ascend_api.core.security import Passwords, email_fingerprint, new_token
from ascend_api.core.sessions import Resolved, SessionStore
from ascend_api.core.tenancy import (
    MAX_TOKEN_LENGTH,
    RequestContext,
    SessionContext,
    TenantDB,
    clear_session_cookie,
    client_ip,
    public,
    require,
    set_csrf_cookie,
    set_session_cookie,
    settings_of,
    user_agent,
)
from ascend_api.modules.identity import service
from ascend_api.modules.identity.schemas import (
    AuditOut,
    CsrfOut,
    LoginIn,
    MemberCreate,
    MemberOut,
    MemberPatch,
    MembershipChoiceOut,
    MetaOut,
    PasswordChangeIn,
    PersonalSettings,
    ProfileOut,
    ProfilePatch,
    SelectTenantIn,
    SessionOut,
    TenantOut,
    TenantPatch,
    TenantRef,
    UserOut,
)

API_VERSION = "3.0.0"
DEMO_NOTICE = "محتوى تجريبي — ليس من المنهج"

auth = APIRouter(prefix="/api/v1/auth", tags=["auth"])
router = APIRouter(prefix="/api/v1", tags=["identity"])


def _sessions(request: Request) -> SessionStore:
    store: SessionStore = request.app.state.sessions
    return store


def _passwords(request: Request) -> Passwords:
    passwords: Passwords = request.app.state.passwords
    return passwords


def _limiter(request: Request) -> RateLimiter:
    limiter: RateLimiter = request.app.state.limiter
    return limiter


def _seconds_until(moment: datetime | None) -> int:
    if moment is None:
        return 0
    return int((moment - datetime.now(UTC)).total_seconds())


def _session_out(store: SessionStore, token: str, resolved: Resolved) -> SessionOut:
    if resolved.user_id is None:
        raise AppError("not_authenticated", 401)
    tenant = None
    if resolved.tenant_id is not None and resolved.tenant_name is not None and resolved.tenant_slug is not None:
        tenant = TenantRef(id=resolved.tenant_id, name=resolved.tenant_name, slug=resolved.tenant_slug)
    return SessionOut(
        user=UserOut(
            id=resolved.user_id,
            email=resolved.email or "",
            display_name=resolved.display_name or "",
            locale=resolved.locale or "ar",
        ),
        tenant=tenant,
        role=Role(resolved.role) if resolved.role else None,
        permissions=permissions_for(resolved.role),
        memberships=[
            MembershipChoiceOut(tenant_id=m.tenant_id, tenant_name=m.tenant_name, tenant_slug=m.tenant_slug, role=Role(m.role))
            for m in store.memberships(token)
        ],
        idle_expires_at=resolved.idle_expires_at,
        absolute_expires_at=resolved.absolute_expires_at,
    )


def _issue(response: Response, settings: Settings, store: SessionStore, token: str) -> SessionOut:
    resolved = store.resolve(token)
    if resolved is None or resolved.status != "ok":
        raise AppError("not_authenticated", 401)
    set_session_cookie(response, settings, token, _seconds_until(resolved.absolute_expires_at))
    return _session_out(store, token, resolved)


# --- public ------------------------------------------------------------------------------


@auth.get("/csrf", response_model=CsrfOut, dependencies=[Depends(public)])
def csrf(request: Request, response: Response) -> CsrfOut:
    """Issue the double-submit CSRF cookie (readable by the page, never HttpOnly, SameSite=Strict)."""
    settings = settings_of(request)
    token = request.cookies.get(settings.csrf_cookie_name)
    if not token or len(token) > MAX_TOKEN_LENGTH:
        token = new_token()
    set_csrf_cookie(response, settings, token)
    return CsrfOut(csrf_token=token)


@auth.post("/login", response_model=SessionOut, dependencies=[Depends(public)])
def login(body: LoginIn, request: Request, response: Response) -> SessionOut:
    settings, store, passwords = settings_of(request), _sessions(request), _passwords(request)
    ip, agent = client_ip(request), user_agent(request)
    limiter = _limiter(request)
    limiter.check(f"login:ip:{ip}", settings.login_ip_limit, settings.login_window_seconds)
    fingerprint = email_fingerprint(body.email, settings.fingerprint_secret).hex()
    limiter.check(f"login:email:{fingerprint}", settings.login_email_limit, settings.login_window_seconds)

    credentials = store.lookup_credentials(body.email)
    verified = passwords.verify(credentials.password_hash if credentials else None, body.password)
    if credentials is None or not verified or credentials.status != "active":
        store.record_event(
            "login_failed", user_id=credentials.user_id if credentials else None, email=body.email, ip=ip, user_agent=agent
        )
        raise AppError("invalid_credentials", 401)

    presented = request.cookies.get(settings.session_cookie_name)
    if presented and len(presented) <= MAX_TOKEN_LENGTH:
        store.revoke(presented)  # login always rotates: the old token dies here
    token = store.create(credentials.user_id, credentials.auth_version, agent, ip)
    if token is None:
        raise AppError("invalid_credentials", 401)
    memberships = store.memberships(token)
    if not memberships:
        store.revoke(token)
        store.record_event(
            "login_denied",
            user_id=credentials.user_id,
            email=body.email,
            ip=ip,
            user_agent=agent,
            detail={"reason": "no_membership"},
        )
        raise AppError("no_membership", 403)
    if len(memberships) == 1:
        token = store.select_tenant(token, memberships[0].tenant_id)
        if token is None:
            raise AppError("no_membership", 403)
    store.record_event("login_success", user_id=credentials.user_id, email=body.email, ip=ip, user_agent=agent)
    set_csrf_cookie(response, settings, new_token())
    return _issue(response, settings, store, token)


@router.get("/meta", response_model=MetaOut, dependencies=[Depends(public)])
def meta(request: Request) -> MetaOut:
    settings = settings_of(request)
    return MetaOut(
        api_version=API_VERSION,
        server_time=datetime.now(UTC),
        demo_content_notice=DEMO_NOTICE,
        session_idle_days=settings.session_idle_days,
        session_absolute_days=settings.session_absolute_days,
    )


# --- signed in, tenant not required --------------------------------------------------


@auth.get("/session", response_model=SessionOut)
def current_session(request: Request, ctx: SessionContext) -> SessionOut:
    store = _sessions(request)
    resolved = store.resolve(ctx.token)
    if resolved is None or resolved.status != "ok":
        raise AppError("not_authenticated", 401)
    return _session_out(store, ctx.token, resolved)


@auth.post("/tenant", response_model=SessionOut)
def select_tenant(body: SelectTenantIn, request: Request, response: Response, ctx: SessionContext) -> SessionOut:
    settings, store = settings_of(request), _sessions(request)
    token = store.select_tenant(ctx.token, body.tenant_id)
    if token is None:
        raise AppError("forbidden", 403)
    store.record_event(
        "tenant_selected",
        user_id=ctx.user_id,
        ip=client_ip(request),
        user_agent=user_agent(request),
        detail={"tenant_id": str(body.tenant_id)},
    )
    return _issue(response, settings, store, token)


@auth.post("/logout", status_code=204)
def logout(request: Request, ctx: SessionContext) -> Response:
    settings, store = settings_of(request), _sessions(request)
    store.revoke(ctx.token)
    store.record_event("logout", user_id=ctx.user_id, ip=client_ip(request), user_agent=user_agent(request))
    response = Response(status_code=204)
    clear_session_cookie(response, settings)
    return response


@auth.post("/password", status_code=204)
def change_password(body: PasswordChangeIn, request: Request, ctx: SessionContext) -> Response:
    settings, store, passwords = settings_of(request), _sessions(request), _passwords(request)
    _limiter(request).check(f"password:{ctx.user_id}", settings.sensitive_limit, settings.sensitive_window_seconds)
    credentials = store.lookup_credentials(ctx.email)
    if credentials is None or not passwords.verify(credentials.password_hash, body.current_password):
        store.record_event("password_change_failed", user_id=ctx.user_id, ip=client_ip(request), user_agent=user_agent(request))
        raise AppError("invalid_credentials", 400)
    if body.new_password.strip().lower() == ctx.email:
        raise AppError("validation_error", 422, {"fields": [{"field": "body.new_password", "issue": "too_weak"}]})
    token = store.set_password(ctx.token, passwords.hash(body.new_password))
    if token is None:
        raise AppError("not_authenticated", 401)
    store.record_event("password_changed", user_id=ctx.user_id, ip=client_ip(request), user_agent=user_agent(request))
    response = Response(status_code=204)
    resolved = store.resolve(token)
    set_session_cookie(response, settings, token, _seconds_until(resolved.absolute_expires_at if resolved else None))
    return response


# --- tenant-scoped -------------------------------------------------------------------------

TenantReader = Annotated[RequestContext, Depends(require(Permission.TENANT_READ))]
TenantManager = Annotated[RequestContext, Depends(require(Permission.TENANT_MANAGE))]
MembersReader = Annotated[RequestContext, Depends(require(Permission.MEMBERS_READ))]
MembersManager = Annotated[RequestContext, Depends(require(Permission.MEMBERS_MANAGE))]
AuditReader = Annotated[RequestContext, Depends(require(Permission.AUDIT_READ))]
SettingsSelf = Annotated[RequestContext, Depends(require(Permission.SETTINGS_SELF))]


@router.get("/tenant", response_model=TenantOut)
def read_tenant(ctx: TenantReader, db: TenantDB) -> TenantOut:
    return service.get_tenant(db, ctx)


@router.patch("/tenant", response_model=TenantOut)
def update_tenant(body: TenantPatch, ctx: TenantManager, db: TenantDB) -> TenantOut:
    return service.rename_tenant(db, ctx, body.name)


@router.get("/members", response_model=Page[MemberOut])
def members(ctx: MembersReader, db: TenantDB, page: Paging) -> Page[MemberOut]:
    return service.list_members(db, page)


@router.post("/members", response_model=MemberOut, status_code=201)
def add_member(body: MemberCreate, request: Request, ctx: MembersManager, db: TenantDB) -> MemberOut:
    settings = settings_of(request)
    _limiter(request).check(f"members:{ctx.user_id}", settings.sensitive_limit, settings.sensitive_window_seconds)
    if body.role == Role.OWNER and ctx.role != Role.OWNER:
        raise AppError("forbidden", 403)
    return service.create_member(db, ctx, body, _passwords(request).hash(body.temporary_password))


@router.patch("/members/{membership_id}", response_model=MemberOut)
def change_member(membership_id: uuid.UUID, body: MemberPatch, ctx: MembersManager, db: TenantDB) -> MemberOut:
    return service.update_member(db, ctx, membership_id, body)


@router.get("/audit", response_model=Page[AuditOut])
def audit_log(ctx: AuditReader, db: TenantDB, page: Paging) -> Page[AuditOut]:
    return service.list_audit(db, page)


@router.get("/me/settings", response_model=PersonalSettings)
def my_settings(ctx: SettingsSelf, db: TenantDB) -> PersonalSettings:
    return service.get_settings(db, ctx)


@router.put("/me/settings", response_model=PersonalSettings)
def save_my_settings(body: PersonalSettings, ctx: SettingsSelf, db: TenantDB) -> PersonalSettings:
    return service.put_settings(db, ctx, body)


@router.patch("/me/profile", response_model=ProfileOut)
def update_my_profile(body: ProfilePatch, ctx: SettingsSelf, db: TenantDB) -> ProfileOut:
    return service.update_profile(db, ctx, body)
