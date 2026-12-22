"""Passwords (Argon2id), session tokens and constant-time comparison.

Sign-in never hands a stored hash to the API (SEC-004). The database gives the API a challenge, which is
the stored hash without its digest ("$argon2id$v=19$m=…,t=…,p=…$<salt>"). The API computes Argon2id over
the password with those parameters and that salt, and the database compares this proof with the stored hash.
An unknown address gets a stable, made-up challenge, so the two cases cost and look the same.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import logging
import re
import secrets
from dataclasses import dataclass
from typing import Literal

from argon2 import PasswordHasher, Type
from argon2.low_level import ARGON2_VERSION, hash_secret

log = logging.getLogger("ascend")

# production: RFC 9106 second recommendation (m=64 MiB, t=3), above the OWASP minimum (m=19 MiB, t=2).
# test: cheap parameters so the suite stays fast; hashes carry their own parameters.
_PROFILES: dict[str, dict[str, int]] = {
    "production": {"time_cost": 3, "memory_cost": 64 * 1024, "parallelism": 2},
    "test": {"time_cost": 1, "memory_cost": 8 * 1024, "parallelism": 1},
}

# The one stored format (migration 0002 pins it in a CHECK constraint): Argon2id v19, 16-byte salt, 32-byte digest.
SALT_BYTES = 16
DIGEST_BYTES = 32
_CHALLENGE = re.compile(r"^\$argon2id\$v=19\$m=([0-9]{1,8}),t=([0-9]{1,3}),p=([0-9]{1,3})\$([A-Za-z0-9+/]{22})$")

# The most a challenge may ask the API to compute. The production profile needs 64 MiB and t=3; a challenge
# beyond these limits is not computed, so a doctored hash cannot make one sign-in exhaust the server.
MAX_MEMORY_KIB = 256 * 1024
MAX_TIME_COST = 10
MAX_PARALLELISM = 8


@dataclass(frozen=True)
class Challenge:
    memory_cost: int
    time_cost: int
    parallelism: int
    salt: bytes

    @property
    def parameters(self) -> tuple[int, int, int]:
        return self.memory_cost, self.time_cost, self.parallelism


def parse_challenge(value: str | None) -> Challenge | None:
    """The parameters and salt of a well-formed challenge that is cheap enough to compute; otherwise None."""
    match = _CHALLENGE.match(value or "")
    if match is None:
        return None
    memory, time_cost, parallelism = (int(group) for group in match.groups()[:3])
    if not (
        1 <= parallelism <= MAX_PARALLELISM and 1 <= time_cost <= MAX_TIME_COST and 8 * parallelism <= memory <= MAX_MEMORY_KIB
    ):
        return None
    try:
        salt = base64.b64decode(match.group(4) + "==", validate=True)
    except binascii.Error:  # pragma: no cover - the pattern admits only base64 characters
        return None
    return Challenge(memory, time_cost, parallelism, salt)


class Passwords:
    def __init__(self, profile: Literal["production", "test"]) -> None:
        self.parameters = dict(_PROFILES[profile])
        self._hasher = PasswordHasher(
            time_cost=self.parameters["time_cost"],
            memory_cost=self.parameters["memory_cost"],
            parallelism=self.parameters["parallelism"],
            hash_len=DIGEST_BYTES,
            salt_len=SALT_BYTES,
            type=Type.ID,
        )

    def hash(self, password: str) -> str:
        return self._hasher.hash(password)

    def proof(self, password: str, challenge: str | None) -> str:
        """Argon2id of the password with the challenge's parameters and salt: equal to the stored hash only
        when the password is right.

        A challenge that is malformed or too costly is computed with this profile's parameters over a random
        salt instead. That proof matches no stored hash, costs what a real attempt costs, and keeps the
        sign-in answer the same as for a wrong password.
        """
        parsed = parse_challenge(challenge)
        if parsed is None:
            log.warning("a sign-in challenge was malformed or too costly; the attempt will fail")
            parsed = Challenge(
                self.parameters["memory_cost"],
                self.parameters["time_cost"],
                self.parameters["parallelism"],
                secrets.token_bytes(SALT_BYTES),
            )
        encoded = hash_secret(
            password.encode("utf-8"),
            parsed.salt,
            time_cost=parsed.time_cost,
            memory_cost=parsed.memory_cost,
            parallelism=parsed.parallelism,
            hash_len=DIGEST_BYTES,
            type=Type.ID,
            version=ARGON2_VERSION,
        )
        return encoded.decode("ascii")

    def is_current(self, challenge: str | None) -> bool:
        """Whether a challenge (so the hash behind it) already uses this profile's parameters (SEC-019)."""
        parsed = parse_challenge(challenge)
        current = (self.parameters["memory_cost"], self.parameters["time_cost"], self.parameters["parallelism"])
        return parsed is not None and parsed.parameters == current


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
