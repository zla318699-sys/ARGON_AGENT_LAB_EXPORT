"""Runtime settings, read from ASCEND_* environment variables.

The default environment is production: an instance started without ASCEND_ENV gets the strict checks below,
not the development conveniences. Development and test must say so (ASCEND_ENV=development or test).
"""

from __future__ import annotations

import ipaddress
import os
import secrets
from functools import cached_property
from typing import Final, Literal, Self
from urllib.parse import urlsplit

from pydantic import PrivateAttr, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

IPNetwork = ipaddress.IPv4Network | ipaddress.IPv6Network

MIN_FINGERPRINT_KEY: Final = 32
# The database's own ceiling on failed proofs per account and window (ACCOUNT_FAILURE_LIMIT, migration 0002).
DATABASE_ACCOUNT_FAILURE_LIMIT: Final = 200
# Settings that were renamed. Unknown names are ignored, so an old name left in an environment would
# quietly fall back to the new setting's default; these are refused instead, naming what replaced them.
RETIRED_SETTINGS: Final = {
    "ASCEND_LOGIN_IP_LIMIT": "ASCEND_LOGIN_NETWORK_LIMIT and ASCEND_LOGIN_NETWORK_FAILURE_LIMIT",
}
RATE_LIMIT_FIELDS: Final = (
    "login_network_limit",
    "login_network_failure_limit",
    "login_email_limit",
    "login_account_limit",
    "login_window_seconds",
    "sensitive_limit",
    "sensitive_window_seconds",
)
DEVELOPMENT_ORIGINS: Final = [
    "http://127.0.0.1:5173",
    "http://127.0.0.1:4173",
    "http://localhost:5173",
    "http://localhost:4173",
]


def is_loopback_host(host: str) -> bool:
    host = host.lower().rstrip(".")
    if host == "localhost" or host.endswith(".localhost"):
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


class Settings(BaseSettings):
    # hide_input_in_errors: a configuration error must never print the database URL or the keys it was given.
    model_config = SettingsConfigDict(env_prefix="ASCEND_", extra="ignore", hide_input_in_errors=True)

    env: Literal["development", "test", "production"] = "production"
    database_url: str = "postgresql+psycopg://ascend_app@127.0.0.1:55432/ascend"
    migration_database_url: str | None = None
    allowed_origins: list[str] = DEVELOPMENT_ORIGINS
    # Host headers the API answers to. Required in production; empty elsewhere means any host.
    allowed_hosts: list[str] = []
    cookie_secure: bool = True
    session_idle_days: int = 7
    session_absolute_days: int = 30
    upload_dir: str = "./var/uploads"
    max_upload_mb: int = 20
    # Every request body is capped here, before any handler or authentication runs (SEC-001).
    max_body_bytes: int = 64 * 1024
    argon2_profile: Literal["production", "test"] = "production"
    # HMAC key for email fingerprints in rate-limit keys and the auth log. Required in production.
    fingerprint_key: SecretStr | None = None
    # Sign-in limits per window (SEC-002, SEC-015). A network is an IPv4 address or an IPv6 /64.
    login_network_limit: int = 300  # every attempt from one network
    login_network_failure_limit: int = 60  # failed attempts from one network, whatever the email
    login_email_limit: int = 10  # failed attempts for one email from one network; a success clears it
    login_account_limit: int = 100  # failed attempts for one email from every network together
    login_window_seconds: int = 900
    sensitive_limit: int = 30
    sensitive_window_seconds: int = 600
    rate_limit_namespace: str = ""
    # Networks of reverse proxies whose X-Forwarded-For entries are believed (for example 10.0.0.0/8).
    trusted_proxies: list[str] = []
    pool_size: int = 10

    _random_fingerprint_key: bytes = PrivateAttr(default_factory=lambda: secrets.token_bytes(32))

    @model_validator(mode="after")
    def _guard(self) -> Self:
        present = {name.upper() for name in os.environ}
        for retired, replacement in RETIRED_SETTINGS.items():
            if retired in present:
                raise ValueError(f"{retired} was retired: set {replacement} instead")
        if not (1 <= self.session_idle_days <= self.session_absolute_days):
            raise ValueError("session idle lifetime must be between 1 day and the absolute lifetime")
        for name in RATE_LIMIT_FIELDS:
            if getattr(self, name) < 1:
                raise ValueError(f"ASCEND_{name.upper()} must be at least 1")
        if self.login_account_limit >= DATABASE_ACCOUNT_FAILURE_LIMIT:
            # Only real accounts reach the database's ceiling; the API's must trip first for every address alike.
            raise ValueError(f"ASCEND_LOGIN_ACCOUNT_LIMIT must stay below {DATABASE_ACCOUNT_FAILURE_LIMIT}")
        if self.max_upload_mb < 1 or self.max_upload_mb > 200:
            raise ValueError("ASCEND_MAX_UPLOAD_MB must be between 1 and 200")
        if not (1024 <= self.max_body_bytes <= 1024 * 1024):
            raise ValueError("ASCEND_MAX_BODY_BYTES must be between 1 KiB and 1 MiB")
        if self.fingerprint_key is not None and len(self.fingerprint_key.get_secret_value()) < MIN_FINGERPRINT_KEY:
            raise ValueError(f"ASCEND_FINGERPRINT_KEY must be at least {MIN_FINGERPRINT_KEY} characters")
        for network in self.trusted_proxies:
            try:
                ipaddress.ip_network(network, strict=False)
            except ValueError:
                raise ValueError("ASCEND_TRUSTED_PROXIES must list IP networks such as 10.0.0.0/8") from None
        if self.env == "production":
            self._guard_production()
        return self

    def _guard_production(self) -> None:
        if not self.cookie_secure:
            raise ValueError("ASCEND_COOKIE_SECURE must stay true in production")
        if self.argon2_profile != "production":
            raise ValueError("ASCEND_ARGON2_PROFILE must be production in production")
        if "allowed_origins" not in self.model_fields_set or not self.allowed_origins:
            raise ValueError("ASCEND_ALLOWED_ORIGINS must be set explicitly in production")
        for origin in self.allowed_origins:
            parts = urlsplit(origin)
            if parts.scheme != "https" or not parts.hostname or is_loopback_host(parts.hostname):
                raise ValueError("ASCEND_ALLOWED_ORIGINS must be https and not loopback in production")
        if not self.allowed_hosts:
            raise ValueError("ASCEND_ALLOWED_HOSTS must be set in production")
        if self.fingerprint_key is None:
            raise ValueError("ASCEND_FINGERPRINT_KEY must be set in production")

    @property
    def session_cookie_name(self) -> str:
        # __Host- cookies must be Secure, Path=/ and have no Domain: no subdomain can overwrite them.
        return "__Host-ascend_session" if self.cookie_secure else "ascend_session"

    @property
    def csrf_cookie_name(self) -> str:
        return "__Host-ascend_csrf" if self.cookie_secure else "ascend_csrf"

    @property
    def idle_seconds(self) -> int:
        return self.session_idle_days * 86400

    @property
    def absolute_seconds(self) -> int:
        return self.session_absolute_days * 86400

    @property
    def normalized_origins(self) -> frozenset[str]:
        return frozenset(o.rstrip("/").lower() for o in self.allowed_origins)

    @property
    def normalized_hosts(self) -> frozenset[str]:
        return frozenset(h.strip().lower().rstrip(".") for h in self.allowed_hosts if h.strip())

    @property
    def fingerprint_secret(self) -> bytes:
        """The configured key, or one random key per settings object (so per process) when none is set."""
        if self.fingerprint_key is not None:
            return self.fingerprint_key.get_secret_value().encode("utf-8")
        return self._random_fingerprint_key

    @cached_property
    def trusted_networks(self) -> tuple[IPNetwork, ...]:
        return tuple(ipaddress.ip_network(n, strict=False) for n in self.trusted_proxies)

    @property
    def send_hsts(self) -> bool:
        return self.env == "production"
