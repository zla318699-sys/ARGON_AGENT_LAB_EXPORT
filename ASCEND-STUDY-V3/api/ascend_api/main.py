"""Application factory: one modular monolith, all routes under /api."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.routing import APIRoute
from starlette.types import ASGIApp

from ascend_api.core.config import Settings
from ascend_api.core.db import Database
from ascend_api.core.errors import install_handlers
from ascend_api.core.logging import install_redaction
from ascend_api.core.middleware import (
    BodyLimitMiddleware,
    CsrfMiddleware,
    SecurityHeadersMiddleware,
    TrustedHostMiddleware,
)
from ascend_api.core.rate_limit import RateLimiter
from ascend_api.core.security import Passwords
from ascend_api.core.sessions import SessionStore
from ascend_api.core.tenancy import public
from ascend_api.modules.identity.router import API_VERSION
from ascend_api.modules.identity.router import auth as auth_router
from ascend_api.modules.identity.router import router as identity_router


def operation_id(route: APIRoute) -> str:
    """Readable operation ids (the handler name) for the generated web client."""
    return route.name


class AscendAPI(FastAPI):
    """FastAPI whose security middleware wraps the whole stack, Starlette's error middleware included.

    Middleware added with add_middleware runs inside ServerErrorMiddleware, so a 500 would leave without the
    security headers (SEC-012). Wrapping here keeps every response, 500s and early rejections included,
    behind the same headers, host check, body limit and CSRF check.
    """

    def build_middleware_stack(self) -> ASGIApp:
        settings: Settings = self.state.settings
        app: ASGIApp = super().build_middleware_stack()
        app = CsrfMiddleware(app, settings)
        app = BodyLimitMiddleware(app, settings.max_body_bytes)
        if settings.normalized_hosts:
            app = TrustedHostMiddleware(app, settings.normalized_hosts)
        return SecurityHeadersMiddleware(app, hsts=settings.send_hsts)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    install_redaction()
    show_docs = settings.env != "production"
    db = Database(settings.database_url, settings.pool_size)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        yield
        db.dispose()

    app = AscendAPI(
        title="ASCEND STUDY API",
        version=API_VERSION,
        docs_url="/api/docs" if show_docs else None,
        redoc_url=None,
        openapi_url="/api/v1/openapi.json" if show_docs else None,
        lifespan=lifespan,
        generate_unique_id_function=operation_id,
        # A missing or extra slash is a 404, not a redirect that could carry a request somewhere else (SEC-020).
        redirect_slashes=False,
    )
    app.state.settings = settings
    app.state.db = db
    app.state.passwords = Passwords(settings.argon2_profile)
    app.state.sessions = SessionStore(db, settings.idle_seconds, settings.absolute_seconds, settings.fingerprint_secret)
    app.state.limiter = RateLimiter(db, settings.rate_limit_namespace)

    install_handlers(app)

    @app.get("/api/health", dependencies=[Depends(public)], include_in_schema=False)
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(auth_router)
    app.include_router(identity_router)
    return app


def app_factory() -> FastAPI:
    """Entry point for `uvicorn --factory ascend_api.main:app_factory` (settings from ASCEND_* variables)."""
    return create_app()
