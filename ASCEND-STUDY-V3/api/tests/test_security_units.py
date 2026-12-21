"""Unit tests for password hashing, tokens, CSRF comparison, log redaction and settings guards."""

from __future__ import annotations

import logging

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from ascend_api.core.config import Settings
from ascend_api.core.logging import RedactingFilter
from ascend_api.core.security import Passwords, hash_token, new_token, tokens_equal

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


def test_production_refuses_insecure_cookies() -> None:
    with pytest.raises(ValueError):
        Settings(env="production", cookie_secure=False, database_url="postgresql+psycopg://x@h/d")


def test_secure_cookies_use_host_prefix() -> None:
    secure = Settings(cookie_secure=True, database_url="postgresql+psycopg://x@h/d")
    plain = Settings(cookie_secure=False, database_url="postgresql+psycopg://x@h/d")
    assert secure.session_cookie_name.startswith("__Host-")
    assert secure.csrf_cookie_name.startswith("__Host-")
    assert not plain.session_cookie_name.startswith("__Host-")
