"""HTTP routes for sign-in, sessions, tenant, members, audit and personal settings."""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response

from ascend_api.core.config import Settings
from ascend_api.core.errors import AppError
from ascend_api.core.pagination import Page, Paging
from ascend_api.core.permissions import Permission, Role, permissions_for
from ascend_api.core.rate_limit import RateLimiter, rate_limited
from ascend_api.core.security import Passwords, new_token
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
from ascend_api.modules.identity.signin import SignInLimits

log = logging.getLogger("ascend")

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
        password_change_required=resolved.password_change_required,
    )


def _open_only_tenant(store: SessionStore, token: str) -> str:
    """Select the tenant of an account with exactly one membership, unless its password must change first.

    Returns the token to keep: the rotated one, or the same one when nothing was selected (the client then
    shows the choice of institution).
    """
    resolved = store.resolve(token)
    if resolved is None or resolved.status != "ok" or resolved.tenant_id is not None or resolved.password_change_required:
        return token
    memberships = store.memberships(token)
    if len(memberships) != 1:
        return token
    return store.select_tenant(token, memberships[0].tenant_id) or token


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
    """Sign in with a proof of the password (SEC-004): the API never reads the stored hash.

    The database hands out the hash's parameters and salt (a made-up but stable set for an unknown
    address), the API computes Argon2id, and auth_login compares the result and opens the session.
    """
    settings, store, passwords = settings_of(request), _sessions(request), _passwords(request)
    ip, agent = client_ip(request), user_agent(request)
    limits = SignInLimits(_limiter(request), store, settings, email=body.email, ip=ip, user_agent=agent)
    limits.count_attempt()
    limits.check(limits.failure_buckets)

    challenge = store.login_challenge(body.email, passwords.parameters)
    proof = passwords.proof(body.password, challenge)
    outcome = store.login(body.email, proof, agent, ip)
    if outcome.status == "locked":
        raise rate_limited(outcome.retry_after)
    if outcome.status == "no_membership":
        limits.succeeded()  # the password was right: clear this network's failures for the address
        raise AppError("no_membership", 403)
    if outcome.status != "ok" or outcome.token is None:
        limits.failed()
        raise AppError("invalid_credentials", 401)
    limits.succeeded()

    presented = request.cookies.get(settings.session_cookie_name)
    if presented and len(presented) <= MAX_TOKEN_LENGTH:
        store.revoke(presented)  # login always rotates: the old token dies here
    if not passwords.is_current(challenge) and not store.upgrade_hash(outcome.token, proof, passwords.hash(body.password)):
        log.warning("an outdated password hash could not be upgraded at sign-in")  # SEC-019; retried next time
    token = _open_only_tenant(store, outcome.token)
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
    if ctx.password_change_required:
        raise AppError("password_change_required", 403)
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
    """Replace the password, proving the current one the same way sign-in does.

    Every session of the user ends; this device continues in a new one. Wrong current passwords count
    against the same buckets as failed sign-ins (SEC-015), so this is no side door for guessing.
    """
    settings, store, passwords = settings_of(request), _sessions(request), _passwords(request)
    ip, agent = client_ip(request), user_agent(request)
    _limiter(request).check(f"password:{ctx.user_id}", settings.sensitive_limit, settings.sensitive_window_seconds)
    limits = SignInLimits(_limiter(request), store, settings, email=ctx.email, ip=ip, user_agent=agent)
    limits.check(limits.local_failure_buckets)
    if body.new_password.strip().lower() == ctx.email:
        raise AppError("validation_error", 422, {"fields": [{"field": "body.new_password", "issue": "too_weak"}]})
    if body.new_password == body.current_password:
        # Keeping the same password would leave an administrator's choice in place (SEC-003).
        raise AppError("validation_error", 422, {"fields": [{"field": "body.new_password", "issue": "same_as_current"}]})

    challenge = store.password_challenge(ctx.token)
    if challenge is None:
        raise AppError("not_authenticated", 401)
    proof = passwords.proof(body.current_password, challenge)
    outcome = store.change_password(ctx.token, proof, passwords.hash(body.new_password), agent, ip)
    if outcome.status == "locked":
        raise rate_limited(outcome.retry_after)
    if outcome.status == "invalid":
        limits.failed()
        raise AppError("invalid_credentials", 400)
    if outcome.status != "ok" or outcome.token is None:
        raise AppError("not_authenticated", 401)
    limits.succeeded()

    token = _open_only_tenant(store, outcome.token)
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
