"""One error envelope for every failure: {"error": {"code", "message", "details"}}.

Messages are localised (Arabic by default, English when Accept-Language asks for it).
Nothing internal leaks: no stack traces, no SQL, no echoed input values.
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DataError, DBAPIError
from sqlalchemy.orm.exc import StaleDataError
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("ascend")

MESSAGES: dict[str, tuple[str, str]] = {
    "not_authenticated": ("سجّل الدخول للمتابعة.", "Sign in to continue."),
    "session_expired": ("انتهت الجلسة. سجّل الدخول من جديد.", "Your session ended. Sign in again."),
    "forbidden": ("ليس لديك صلاحية لهذا الإجراء.", "You don't have permission to do this."),
    "csrf_failed": (
        "تعذّر التحقق من الطلب. حدّث الصفحة وحاول مرة أخرى.",
        "We couldn't verify this request. Refresh and try again.",
    ),
    "origin_rejected": ("مصدر الطلب غير مسموح.", "This request came from an origin that isn't allowed."),
    "invalid_credentials": ("البريد الإلكتروني أو كلمة المرور غير صحيحة.", "The email or password is incorrect."),
    "rate_limited": ("محاولات كثيرة. حاول بعد {retry_after} ثانية.", "Too many attempts. Try again in {retry_after} seconds."),
    "validation_error": ("راجع البيانات المُدخلة.", "Check the details you entered."),
    "not_found": ("العنصر غير موجود.", "Not found."),
    "method_not_allowed": ("هذه العملية غير مدعومة هنا.", "This method isn't supported here."),
    "conflict": ("تغيّرت البيانات في الوقت نفسه. أعد تحميل الصفحة.", "The data changed at the same time. Reload the page."),
    "tenant_required": ("اختر المعهد أولًا.", "Choose an institute first."),
    "password_change_required": (
        "غيّر كلمة المرور المؤقتة قبل المتابعة.",
        "Change your temporary password before you continue.",
    ),
    "no_membership": (
        "حسابك غير مرتبط بأي معهد نشط. تواصل مع مسؤول المعهد.",
        "Your account isn't linked to an active institute. Contact your institute's administrator.",
    ),
    "email_unavailable": ("لا يمكن استخدام هذا البريد الإلكتروني.", "This email address can't be used."),
    "last_owner": (
        "المعهد يحتاج مالكًا واحدًا على الأقل. اجعل عضوًا آخر مالكًا أولًا.",
        "The institute needs at least one owner. Make another member an owner first.",
    ),
    "cannot_change_self": ("لا يمكنك تغيير دورك أو حالتك بنفسك.", "You can't change your own role or status."),
    "payload_too_large": ("الملف أكبر من الحد المسموح.", "The file is larger than allowed."),
    "request_too_large": ("الطلب أكبر من الحد المسموح.", "This request is larger than allowed."),
    "invalid_request": ("الطلب غير صالح.", "This request is invalid."),
    "host_rejected": ("هذا العنوان غير مخدوم هنا.", "This address isn't served here."),
    "unsupported_media_type": ("نوع الملف غير مدعوم.", "This file type isn't supported."),
    "invalid_file": ("الملف تالف أو غير صالح.", "The file is damaged or invalid."),
    "answer_locked": ("لا يمكن تعديل الإجابة بعد التسليم أو انتهاء الوقت.", "Answers can't change after submission or time-out."),
    "attempt_required": ("أجب أولًا، ثم تظهر الإجابة الصحيحة.", "Answer first; the correct answer appears after."),
    "exam_closed": ("انتهى وقت هذا الامتحان.", "This exam has ended."),
    "http_error": ("تعذّر إتمام الطلب.", "The request couldn't be completed."),
    "internal_error": ("حدث خطأ غير متوقع. حاول مرة أخرى.", "Something went wrong. Try again."),
}

# Two transactions that collided (deadlock, serialization failure): the client can safely retry.
RETRYABLE_SQLSTATES = frozenset({"40001", "40P01"})

_STATUS_CODES = {
    400: "invalid_request",
    401: "not_authenticated",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
    413: "request_too_large",
}

# Validation details name fields, never values. A key the client invented (extra_forbidden) is not echoed
# either: it would put attacker-chosen text into the response. The list is capped.
MAX_FIELD_ERRORS = 20
MAX_FIELD_LENGTH = 100


def field_errors(errors: Any) -> list[dict[str, str]]:
    fields: list[dict[str, str]] = []
    for err in errors:
        issue = str(err.get("type", "invalid"))
        loc = tuple(err.get("loc", ()))
        if issue == "extra_forbidden":
            loc = loc[:-1]
        entry = {"field": ".".join(str(p) for p in loc)[:MAX_FIELD_LENGTH], "issue": issue[:MAX_FIELD_LENGTH]}
        if entry not in fields:
            fields.append(entry)
        if len(fields) == MAX_FIELD_ERRORS:
            break
    return fields


class AppError(Exception):
    def __init__(
        self,
        code: str,
        status: int = 400,
        details: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
        **params: Any,
    ) -> None:
        super().__init__(code)
        self.code = code
        self.status = status
        self.details = details or {}
        self.headers = headers
        self.params = params


def language(accept_language: str | None) -> str:
    if accept_language and accept_language.strip().lower().startswith("en"):
        return "en"
    return "ar"


def message(code: str, lang: str, **params: Any) -> str:
    ar, en = MESSAGES.get(code, MESSAGES["http_error"])
    template = en if lang == "en" else ar
    try:
        return template.format(**params)
    except (KeyError, IndexError):
        return template


def error_body(code: str, lang: str, details: dict[str, Any] | None = None, **params: Any) -> dict[str, Any]:
    return {"error": {"code": code, "message": message(code, lang, **params), "details": details or {}}}


def error_response(
    request: Request,
    code: str,
    status: int,
    details: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
    **params: Any,
) -> JSONResponse:
    lang = language(request.headers.get("accept-language"))
    return JSONResponse(error_body(code, lang, details, **params), status_code=status, headers=headers)


def install_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(request: Request, exc: AppError) -> JSONResponse:
        return error_response(request, exc.code, exc.status, exc.details, exc.headers, **exc.params)

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError) -> JSONResponse:
        return error_response(request, "validation_error", 422, {"fields": field_errors(exc.errors())})

    @app.exception_handler(DataError)
    async def _data_error(request: Request, exc: DataError) -> JSONResponse:
        # A value the database cannot store (bad encoding, out of range): the client's input, not a crash.
        log.warning("database refused a value on %s %s", request.method, request.url.path)
        return error_response(request, "validation_error", 422, {"fields": []})

    @app.exception_handler(StaleDataError)
    async def _stale(request: Request, exc: StaleDataError) -> JSONResponse:
        # The row changed or left the caller's view (for example, the caller's own role changed) meanwhile.
        log.warning("stale update refused on %s %s", request.method, request.url.path)
        return error_response(request, "conflict", 409)

    @app.exception_handler(DBAPIError)
    async def _database_error(request: Request, exc: DBAPIError) -> JSONResponse:
        if getattr(exc.orig, "sqlstate", None) in RETRYABLE_SQLSTATES:
            log.warning("concurrent update conflict on %s %s", request.method, request.url.path)
            return error_response(request, "conflict", 409)
        log.error("unhandled database error on %s %s: %s", request.method, request.url.path, type(exc).__name__)
        return error_response(request, "internal_error", 500)

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = _STATUS_CODES.get(exc.status_code, "http_error")
        return error_response(request, code, exc.status_code, headers=getattr(exc, "headers", None))

    @app.exception_handler(Exception)
    async def _unexpected(request: Request, exc: Exception) -> JSONResponse:
        log.error("unhandled error on %s %s: %s", request.method, request.url.path, type(exc).__name__)
        return error_response(request, "internal_error", 500)
