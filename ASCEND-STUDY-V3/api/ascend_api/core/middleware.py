"""ASGI middleware around the whole application: security headers, trusted hosts, body size and CSRF.

They wrap FastAPI's own stack (see AscendAPI in main.py), outside Starlette's error middleware, so even a
500, a 413 or a rejected host carries the security headers. Order, outermost first:

  SecurityHeadersMiddleware   headers on every response (SEC-012, SEC-020 HSTS)
  TrustedHostMiddleware       production: only the configured Host headers (SEC-020)
  BodyLimitMiddleware         every request body capped before any handler runs (SEC-001)
  CsrfMiddleware              every unsafe method, whatever the path (SEC-006)

Paths are compared after removing the ASGI root_path, the way the router sees them (SEC-006).
"""

from __future__ import annotations

import re
from urllib.parse import urlsplit

from starlette.datastructures import Headers, MutableHeaders
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from ascend_api.core.config import Settings
from ascend_api.core.errors import error_response
from ascend_api.core.security import tokens_equal

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})

API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
PERMISSIONS_POLICY = (
    "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()"
)
HSTS = "max-age=63072000; includeSubDomains"
DOCS_PREFIX = "/api/docs"
_DIGITS = re.compile(r"[0-9]{1,19}")


def route_path(scope: Scope) -> str:
    """The path the router matches: scope["path"] without the root_path a proxy mounted the app under."""
    path: str = scope["path"]
    root: str = scope.get("root_path", "")
    if root and path.startswith(root) and (len(path) == len(root) or path[len(root)] == "/"):
        return path[len(root) :] or "/"
    return path


def origin_of(url: str) -> str | None:
    parts = urlsplit(url)
    if not parts.scheme or not parts.netloc:
        return None
    return f"{parts.scheme}://{parts.netloc}".lower()


class SecurityHeadersMiddleware:
    def __init__(self, app: ASGIApp, *, hsts: bool = False) -> None:
        self.app = app
        self.hsts = hsts

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        docs = route_path(scope).startswith(DOCS_PREFIX)

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers.setdefault("X-Content-Type-Options", "nosniff")
                headers.setdefault("Referrer-Policy", "no-referrer")
                headers.setdefault("Permissions-Policy", PERMISSIONS_POLICY)
                headers.setdefault("Cross-Origin-Opener-Policy", "same-origin")
                headers.setdefault("Cross-Origin-Resource-Policy", "same-origin")
                headers.setdefault("X-Frame-Options", "DENY")
                if not docs:
                    headers.setdefault("Content-Security-Policy", API_CSP)
                    headers.setdefault("Cache-Control", "no-store")
                if self.hsts:
                    headers.setdefault("Strict-Transport-Security", HSTS)
            await send(message)

        await self.app(scope, receive, send_with_headers)


class TrustedHostMiddleware:
    """Answers only to the configured Host names; anything else gets 400 in the error envelope."""

    def __init__(self, app: ASGIApp, hosts: frozenset[str]) -> None:
        self.app = app
        self.hosts = hosts

    @staticmethod
    def host_name(value: str) -> str:
        value = value.strip().lower()
        if value.startswith("["):
            return value[: value.find("]") + 1] if "]" in value else value
        return value.rsplit(":", 1)[0].rstrip(".") if ":" in value else value.rstrip(".")

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] not in ("http", "websocket"):
            await self.app(scope, receive, send)
            return
        host = self.host_name(Headers(scope=scope).get("host", ""))
        if host not in self.hosts:
            await error_response(Request(scope), "host_rejected", 400)(scope, receive, send)
            return
        await self.app(scope, receive, send)


class RequestTooLarge(HTTPException):
    """Raised from receive() once a streamed body passes the limit; the 413 handler answers it."""

    def __init__(self) -> None:
        super().__init__(status_code=413)


class BodyLimitMiddleware:
    """A declared Content-Length over the limit is refused before the application runs. A body without one
    (chunked) is counted as it is read, and reading stops with 413 at the limit, so no handler ever holds
    more than the limit in memory."""

    def __init__(self, app: ASGIApp, max_bytes: int) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        declared = Headers(scope=scope).getlist("content-length")
        if declared:
            if len(set(declared)) != 1 or not _DIGITS.fullmatch(declared[0]):
                await error_response(Request(scope), "invalid_request", 400)(scope, receive, send)
                return
            if int(declared[0]) > self.max_bytes:
                await error_response(Request(scope), "request_too_large", 413)(scope, receive, send)
                return

        received = 0
        started = False

        async def limited_receive() -> Message:
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > self.max_bytes:
                    raise RequestTooLarge
            return message

        async def tracking_send(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, limited_receive, tracking_send)
        except RequestTooLarge:
            # Normally the application's 413 handler has answered already; this covers a body read
            # outside it.
            if started:
                raise
            await error_response(Request(scope), "request_too_large", 413)(scope, receive, send)


class CsrfMiddleware:
    """Every state-changing request must come from an allowed Origin and carry X-CSRF-Token equal to the
    CSRF cookie. Login is included (login CSRF). Applies to every path: only GET, HEAD and OPTIONS, exactly
    as written, are exempt."""

    def __init__(self, app: ASGIApp, settings: Settings) -> None:
        self.app = app
        self.settings = settings

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] in SAFE_METHODS:
            await self.app(scope, receive, send)
            return
        request = Request(scope)
        headers = Headers(scope=scope)
        origin = headers.get("origin")
        if origin is None and headers.get("referer"):
            origin = origin_of(headers["referer"])
        if origin is None or origin.rstrip("/").lower() not in self.settings.normalized_origins:
            await error_response(request, "origin_rejected", 403)(scope, receive, send)
            return
        cookie = request.cookies.get(self.settings.csrf_cookie_name)
        header = headers.get("x-csrf-token")
        if not cookie or not header or not tokens_equal(cookie, header):
            await error_response(request, "csrf_failed", 403)(scope, receive, send)
            return
        await self.app(scope, receive, send)
