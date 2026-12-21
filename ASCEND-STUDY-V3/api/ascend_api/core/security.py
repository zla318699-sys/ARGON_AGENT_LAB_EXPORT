"""Passwords (Argon2id), session tokens and constant-time comparison."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from typing import Literal

from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError

# production: RFC 9106 second recommendation (m=64 MiB, t=3), above the OWASP minimum (m=19 MiB, t=2).
# test: cheap parameters so the suite stays fast; hashes carry their own parameters.
_PROFILES: dict[str, dict[str, int]] = {
    "production": {"time_cost": 3, "memory_cost": 64 * 1024, "parallelism": 2},
    "test": {"time_cost": 1, "memory_cost": 8 * 1024, "parallelism": 1},
}


class Passwords:
    def __init__(self, profile: Literal["production", "test"]) -> None:
        self.parameters = dict(_PROFILES[profile])
        self._hasher = PasswordHasher(
            time_cost=self.parameters["time_cost"],
            memory_cost=self.parameters["memory_cost"],
            parallelism=self.parameters["parallelism"],
            type=Type.ID,
        )
        # Verified when the account does not exist, so a missing user costs the same time.
        self._dummy = self._hasher.hash(secrets.token_urlsafe(24))

    def hash(self, password: str) -> str:
        return self._hasher.hash(password)

    def verify(self, stored: str | None, password: str) -> bool:
        try:
            matched = self._hasher.verify(stored or self._dummy, password)
        except (VerificationError, InvalidHashError):
            return False
        return bool(matched) and stored is not None

    def needs_rehash(self, stored: str) -> bool:
        return self._hasher.check_needs_rehash(stored)


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> bytes:
    return hashlib.sha256(token.encode("utf-8")).digest()


def tokens_equal(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))


def email_fingerprint(email: str, key: bytes) -> bytes:
    """Keyed HMAC-SHA256 of the normalised email, for rate-limit keys and the auth log.

    Keyed so a leaked auth log or rate-limit table cannot be reversed by hashing a list of known
    addresses (SEC-011); the key is ASCEND_FINGERPRINT_KEY.
    """
    return hmac.new(key, email.strip().lower().encode("utf-8"), hashlib.sha256).digest()
