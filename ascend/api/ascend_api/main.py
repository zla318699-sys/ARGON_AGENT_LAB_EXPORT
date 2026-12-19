import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Any

from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, select, text
from sqlalchemy.orm import Session, sessionmaker

from .config import Settings, get_settings
from .db import make_engine, make_session_factory, system_scope, tenant_scope
from .models import PHASE1_ROLES, AuthSession, Role, StudyTask, Subject, Tenant, User
from .ratelimit import SlidingWindowLimiter
from .security import new_token, token_digest, tokens_match, verify_password

SESSION_COOKIE = "ascend_session"
CSRF_COOKIE = "ascend_csrf"
CSRF_HEADER = "x-csrf-token"
UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class LoginBody(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=256)


@dataclass(frozen=True)
class Principal:
    user_id: uuid.UUID
    tenant_id: uuid.UUID
    role: Role
    session_hash: str


def _error(status_code: int, code: str) -> JSONResponse:
    return JSONResponse({"error": code}, status_code=status_code)


def create_app(settings: Settings | None = None, session_factory: sessionmaker[Session] | None = None) -> FastAPI:
    settings = settings or get_settings()
    factory = session_factory or make_session_factory(make_engine(settings.database_url))
    per_account = SlidingWindowLimiter(settings.login_max_attempts, settings.login_window_seconds)
    per_ip = SlidingWindowLimiter(settings.login_max_attempts * 4, settings.login_window_seconds)

    app = FastAPI(title="ASCEND STUDY API", version="0.1.0", docs_url=None, redoc_url=None)
    app.state.factory = factory
    app.state.limiters = (per_account, per_ip)

    @app.exception_handler(HTTPException)
    async def http_error(_: Request, exc: HTTPException) -> JSONResponse:
        return _error(exc.status_code, str(exc.detail))

    @app.middleware("http")
    async def csrf_and_origin(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
        if request.method in UNSAFE_METHODS:
            origin = request.headers.get("origin")
            if origin is not None and origin not in settings.allowed_origins:
                return _error(status.HTTP_403_FORBIDDEN, "origin_not_allowed")
            if not tokens_match(request.cookies.get(CSRF_COOKIE), request.headers.get(CSRF_HEADER)):
                return _error(status.HTTP_403_FORBIDDEN, "csrf_failed")
        response = await call_next(request)
        response.headers.setdefault("Cache-Control", "no-store")
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "same-origin")
        return response

    def set_cookie(response: Response, name: str, value: str, *, http_only: bool, max_age: int) -> None:
        response.set_cookie(
            name,
            value,
            max_age=max_age,
            httponly=http_only,
            secure=settings.cookie_secure,
            samesite="strict" if name == CSRF_COOKIE else "lax",
            path="/",
        )

    def current_principal(request: Request) -> Principal:
        token = request.cookies.get(SESSION_COOKIE)
        if not token:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "not_signed_in")
        digest = token_digest(token)
        with system_scope(factory) as db:
            row = db.execute(
                text("SELECT user_id, tenant_id, role, expires_at FROM ascend_auth_resolve_session(:h)"),
                {"h": digest},
            ).first()
        if row is None or row.expires_at <= datetime.now(UTC):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "not_signed_in")
        return Principal(row.user_id, row.tenant_id, Role(row.role), digest)

    def require_roles(*roles: Role) -> Callable[[Principal], Principal]:
        def dependency(principal: Annotated[Principal, Depends(current_principal)]) -> Principal:
            if principal.role not in roles:
                raise HTTPException(status.HTTP_403_FORBIDDEN, "forbidden")
            return principal

        return dependency

    def user_payload(db: Session, principal: Principal) -> dict[str, Any]:
        user = db.get(User, principal.user_id)
        tenant = db.get(Tenant, principal.tenant_id)
        if user is None or tenant is None:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "not_signed_in")
        return {
            "id": str(user.id),
            "displayName": user.display_name,
            "email": user.email,
            "role": user.role.value,
            "tenant": {"slug": tenant.slug, "name": tenant.name},
        }

    @app.get("/api/health")
    def health() -> dict[str, Any]:
        return {"status": "ok"}

    @app.get("/api/auth/csrf")
    def csrf(response: Response) -> dict[str, Any]:
        token = new_token()
        set_cookie(response, CSRF_COOKIE, token, http_only=False, max_age=settings.session_ttl_hours * 3600)
        return {"csrfToken": token}

    @app.post("/api/auth/login")
    def login(body: LoginBody, request: Request, response: Response) -> dict[str, Any]:
        email = body.email.strip().lower()
        ip = request.client.host if request.client else "unknown"
        account_key, ip_key = f"{ip}|{email}", ip
        if per_account.blocked(account_key) or per_ip.blocked(ip_key):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "too_many_attempts")

        with system_scope(factory) as db:
            row = db.execute(
                text("SELECT id, tenant_id, role, password_hash FROM ascend_auth_find_user(:e)"), {"e": email}
            ).first()
        ok = verify_password(row.password_hash if row else None, body.password)
        if not ok or row is None or Role(row.role) not in PHASE1_ROLES:
            per_account.hit(account_key)
            per_ip.hit(ip_key)
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid_credentials")
        per_account.reset(account_key)

        token = new_token()
        principal = Principal(row.id, row.tenant_id, Role(row.role), token_digest(token))
        with tenant_scope(factory, row.tenant_id) as db:
            db.add(
                AuthSession(
                    token_hash=principal.session_hash,
                    user_id=row.id,
                    tenant_id=row.tenant_id,
                    expires_at=datetime.now(UTC) + timedelta(hours=settings.session_ttl_hours),
                )
            )
            db.flush()
            payload = user_payload(db, principal)
        set_cookie(response, SESSION_COOKIE, token, http_only=True, max_age=settings.session_ttl_hours * 3600)
        # Rotate the CSRF token at sign-in.
        set_cookie(response, CSRF_COOKIE, new_token(), http_only=False, max_age=settings.session_ttl_hours * 3600)
        return {"user": payload}

    @app.post("/api/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
    def logout(request: Request) -> Response:
        response = Response(status_code=status.HTTP_204_NO_CONTENT)
        try:
            principal = current_principal(request)
        except HTTPException:
            principal = None
        if principal is not None:
            with tenant_scope(factory, principal.tenant_id) as db:
                db.execute(delete(AuthSession).where(AuthSession.token_hash == principal.session_hash))
        response.delete_cookie(SESSION_COOKIE, path="/")
        return response

    @app.get("/api/auth/me")
    def me(principal: Annotated[Principal, Depends(current_principal)]) -> dict[str, Any]:
        with tenant_scope(factory, principal.tenant_id) as db:
            return {"user": user_payload(db, principal)}

    @app.get("/api/me/dashboard")
    def dashboard(principal: Annotated[Principal, Depends(require_roles(Role.student, Role.owner))]) -> dict[str, Any]:
        today = date.today()
        with tenant_scope(factory, principal.tenant_id) as db:
            subjects = db.scalars(select(Subject).order_by(Subject.position)).all()
            tasks = db.scalars(
                select(StudyTask)
                .where(StudyTask.user_id == principal.user_id, StudyTask.due_on <= today)
                .order_by(StudyTask.done, StudyTask.due_on, StudyTask.title)
            ).all()
            by_subject = {s.id: s for s in subjects}
            return {
                "date": today.isoformat(),
                "subjects": [{"id": str(s.id), "code": s.code, "title": s.title} for s in subjects],
                "tasks": [
                    {
                        "id": str(t.id),
                        "kind": t.kind,
                        "title": t.title,
                        "minutes": t.minutes,
                        "dueOn": t.due_on.isoformat(),
                        "done": t.done,
                        "subject": by_subject[t.subject_id].title if t.subject_id in by_subject else None,
                    }
                    for t in tasks
                ],
            }

    @app.get("/api/owner/members")
    def members(principal: Annotated[Principal, Depends(require_roles(Role.owner))]) -> dict[str, Any]:
        with tenant_scope(factory, principal.tenant_id) as db:
            users = db.scalars(select(User).order_by(User.role, User.display_name)).all()
            return {
                "members": [
                    {"id": str(u.id), "displayName": u.display_name, "email": u.email, "role": u.role.value}
                    for u in users
                ]
            }

    return app
