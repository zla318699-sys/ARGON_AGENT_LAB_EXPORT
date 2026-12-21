"""Unit tests for password hashing, tokens, CSRF comparison, log redaction and settings guards."""

from __future__ import annotations

import hashlib
import logging
import sys
from typing import Any

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st
from pydantic import ValidationError

from ascend_api.core.config import Settings
from ascend_api.core.logging import RedactingFilter
from ascend_api.core.security import Passwords, email_fingerprint, hash_token, new_token, tokens_equal

PASSWORDS = Passwords("test")


def test_password_round_trip_uses_argon2id() -> None:
    stored = PASSWORDS.hash("a long enough password")
    assert stored.startswith("$argon2id$")
    assert PASSWORDS.verify(stored, "a long enough password")


def test_wrong_password_is_rejected() -> None:
    stored = PASSWORDS.hash("a long enough password")
    assert not PASSWORDS.verify(stored, "a long enough passwordX")


def test_missing_user_still_runs_a_hash_and_fails() -> None:
    assert not PASSWORDS.verify(None, "anything at all")


def test_corrupt_hash_fails_closed() -> None:
    assert not PASSWORDS.verify("not-a-hash", "anything at all")


def test_production_profile_meets_owasp_minimum() -> None:
    params = Passwords("production").parameters
    assert params["memory_cost"] >= 19 * 1024 and params["time_cost"] >= 2


def test_tokens_are_long_random_and_url_safe() -> None:
    tokens = {new_token() for _ in range(200)}
    assert len(tokens) == 200
    assert all(len(t) >= 43 and all(c.isalnum() or c in "-_" for c in t) for t in tokens)


def test_token_hash_is_sha256_bytes() -> None:
    digest = hash_token("abc")
    assert isinstance(digest, bytes) and len(digest) == 32
    assert digest == hash_token("abc")


@given(st.text(min_size=1, max_size=64), st.text(min_size=1, max_size=64))
def test_tokens_equal_matches_plain_equality(a: str, b: str) -> None:
    assert tokens_equal(a, b) == (a == b)


@settings(max_examples=15, deadline=None)
@given(st.text(min_size=10, max_size=40))
def test_any_password_verifies_against_its_own_hash(password: str) -> None:
    assert PASSWORDS.verify(PASSWORDS.hash(password), password)


@settings(max_examples=15, deadline=None)
@given(st.text(min_size=10, max_size=40), st.text(min_size=10, max_size=40))
def test_different_passwords_never_verify(p: str, q: str) -> None:
    if p != q:
        assert not PASSWORDS.verify(PASSWORDS.hash(p), q)


@pytest.mark.parametrize(
    "message",
    [
        "login password=hunter2hunter2 ok",
        'payload {"password": "hunter2hunter2"}',
        "Cookie: __Host-ascend_session=abcdefabcdefabcdefabcdef",
        "Authorization: Bearer abcdefabcdefabcdefabcdef",
        "token=abcdefabcdefabcdefabcdef",
    ],
)
def test_log_filter_redacts_secrets(message: str) -> None:
    record = logging.LogRecord("ascend", logging.INFO, __file__, 1, message, None, None)
    RedactingFilter().filter(record)
    rendered = record.getMessage()
    assert "hunter2" not in rendered and "abcdefabcdef" not in rendered
    assert "[REDACTED]" in rendered


@pytest.mark.parametrize(
    "message",
    [
        'duplicate key value violates unique constraint "users_email_key"\n'
        "DETAIL:  Key (email)=(someone@example.test) already exists.",
        'invalid input syntax for type integer: "someone@example.test"',
        'invalid input value for enum member_role: "someone@example.test"',
    ],
)
def test_values_postgresql_repeats_in_its_errors_are_redacted(message: str) -> None:
    record = logging.LogRecord("ascend", logging.ERROR, __file__, 1, message, None, None)
    RedactingFilter().filter(record)
    assert "someone@example.test" not in record.getMessage()
    assert "[REDACTED]" in record.getMessage()


def test_tracebacks_are_redacted_before_any_handler_formats_them() -> None:
    try:
        raise RuntimeError("login failed for password=hunter2hunter2")
    except RuntimeError:
        record = logging.LogRecord("ascend", logging.ERROR, __file__, 1, "boom", None, sys.exc_info())
    RedactingFilter().filter(record)
    assert record.exc_info is None
    assert record.exc_text is not None
    assert "hunter2hunter2" not in record.exc_text and "[REDACTED]" in record.exc_text
    assert "RuntimeError" in record.exc_text


# --- settings guards (SEC-010, SEC-011, SEC-020) -------------------------------------------

PRODUCTION: dict[str, Any] = {
    "env": "production",
    "database_url": "postgresql+psycopg://x@h/d",
    "allowed_origins": ["https://study.example.org"],
    "allowed_hosts": ["study.example.org"],
    "fingerprint_key": "f" * 64,
}


def without(key: str) -> dict[str, Any]:
    return {k: v for k, v in PRODUCTION.items() if k != key}


def test_a_complete_production_configuration_is_accepted() -> None:
    assert Settings(**PRODUCTION).env == "production"


def test_settings_default_to_production(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ASCEND_ENV", raising=False)
    assert Settings.model_fields["env"].default == "production"


def test_production_refuses_insecure_cookies() -> None:
    with pytest.raises(ValidationError, match="COOKIE_SECURE"):
        Settings(**PRODUCTION, cookie_secure=False)


def test_production_needs_explicit_origins() -> None:
    with pytest.raises(ValidationError, match="ALLOWED_ORIGINS"):
        Settings(**without("allowed_origins"))


@pytest.mark.parametrize(
    "origin",
    ["http://study.example.org", "https://127.0.0.1", "https://localhost:4173", "https://[::1]", "https://127.1.2.3:8443"],
)
def test_production_refuses_plain_http_and_loopback_origins(origin: str) -> None:
    with pytest.raises(ValidationError, match="ALLOWED_ORIGINS"):
        Settings(**(PRODUCTION | {"allowed_origins": [origin]}))


def test_production_refuses_the_test_password_profile() -> None:
    with pytest.raises(ValidationError, match="ARGON2_PROFILE"):
        Settings(**PRODUCTION, argon2_profile="test")


def test_production_needs_allowed_hosts() -> None:
    with pytest.raises(ValidationError, match="ALLOWED_HOSTS"):
        Settings(**without("allowed_hosts"))


def test_production_needs_a_fingerprint_key() -> None:
    with pytest.raises(ValidationError, match="FINGERPRINT_KEY"):
        Settings(**without("fingerprint_key"))


def test_a_short_fingerprint_key_is_refused() -> None:
    with pytest.raises(ValidationError, match="FINGERPRINT_KEY"):
        Settings(**(PRODUCTION | {"fingerprint_key": "short"}))


def test_trusted_proxies_must_be_networks() -> None:
    with pytest.raises(ValidationError, match="TRUSTED_PROXIES"):
        Settings(env="development", trusted_proxies=["not-a-network"])


@pytest.mark.parametrize(
    "values",
    [
        # A short input, so pydantic's repr is not cut in the middle.
        {"env": "production", "database_url": "postgresql+psycopg://u:top-secret-pw@h/d"},
        {"env": "development", "max_body_bytes": "top-secret-pw"},
    ],
)
def test_settings_errors_never_echo_their_input(values: dict[str, Any]) -> None:
    with pytest.raises(ValidationError) as caught:
        Settings(**values)
    assert "top-secret-pw" not in str(caught.value)


def test_the_fingerprint_key_never_appears_in_the_settings_repr() -> None:
    assert "f" * 64 not in repr(Settings(**PRODUCTION))


def test_without_a_key_each_process_gets_a_random_one() -> None:
    first, second = Settings(env="development"), Settings(env="development")
    assert first.fingerprint_secret != second.fingerprint_secret
    assert len(first.fingerprint_secret) >= 32


def test_email_fingerprints_are_keyed_and_normalised() -> None:
    key, other = b"k" * 32, b"o" * 32
    fingerprint = email_fingerprint(" Student@Example.TEST ", key)
    assert fingerprint == email_fingerprint("student@example.test", key)
    assert fingerprint != email_fingerprint("student@example.test", other)
    assert fingerprint != hashlib.sha256(b"student@example.test").digest()
    assert len(fingerprint) == 32


def test_secure_cookies_use_host_prefix() -> None:
    secure = Settings(env="development", cookie_secure=True, database_url="postgresql+psycopg://x@h/d")
    plain = Settings(env="development", cookie_secure=False, database_url="postgresql+psycopg://x@h/d")
    assert secure.session_cookie_name.startswith("__Host-")
    assert secure.csrf_cookie_name.startswith("__Host-")
    assert not plain.session_cookie_name.startswith("__Host-")
