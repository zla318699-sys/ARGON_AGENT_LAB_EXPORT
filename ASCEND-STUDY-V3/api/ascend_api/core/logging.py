"""Log redaction: passwords, tokens, cookies and bearer credentials never reach the logs."""

from __future__ import annotations

import logging
import re

_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"((?:__Host-)?ascend_(?:session|csrf)=)[^;\s,]+", re.I), r"\1[REDACTED]"),
    (re.compile(r"(Bearer\s+)[A-Za-z0-9._~+/=-]+", re.I), r"\1[REDACTED]"),
    (
        re.compile(r"((?:password|passwd|pwd|secret|token|csrf)[\"']?\s*[:=]\s*[\"']?)[^\"'\s,;}&]+", re.I),
        r"\1[REDACTED]",
    ),
    # Values PostgreSQL repeats in its own errors: unique-violation details and rejected input.
    (re.compile(r"(Key \([^)]*\)=\().*?(\) already exists|\) is not present|\)\s*$)", re.M), r"\1[REDACTED]\2"),
    (re.compile(r"(invalid input (?:syntax|value) for [^:\n]*: )\"[^\"\n]*\""), r'\1"[REDACTED]"'),
)


def redact(text: str) -> str:
    for pattern, replacement in _PATTERNS:
        text = pattern.sub(replacement, text)
    return text


_TRACEBACKS = logging.Formatter()


class RedactingFilter(logging.Filter):
    """Redacts the message, the traceback and the stack.

    A handler formats exc_info itself, after every filter has run, so the traceback is rendered here into
    exc_text, redacted, and exc_info is cleared; formatters print exc_text as it is.
    """

    def filter(self, record: logging.LogRecord) -> bool:
        message = redact(record.getMessage())
        record.msg = message
        record.args = None
        if record.exc_info:
            if not record.exc_text:
                record.exc_text = _TRACEBACKS.formatException(record.exc_info)
            record.exc_info = None
        if record.exc_text:
            record.exc_text = redact(record.exc_text)
        if record.stack_info:
            record.stack_info = redact(record.stack_info)
        return True


def install_redaction() -> None:
    redactor = RedactingFilter()
    for name in ("", "ascend", "uvicorn", "uvicorn.error", "uvicorn.access"):
        logger = logging.getLogger(name)
        if not any(isinstance(f, RedactingFilter) for f in logger.filters):
            logger.addFilter(redactor)
        for handler in logger.handlers:
            if not any(isinstance(f, RedactingFilter) for f in handler.filters):
                handler.addFilter(redactor)
