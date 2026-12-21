"""Runtime settings, read from ASCEND_* environment variables."""

from __future__ import annotations

from typing import Literal, Self

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="ASCEND_", extra="ignore")

    env: Literal["development", "test", "production"] = "development"
    database_url: str = "postgresql+psycopg://ascend_app@127.0.0.1:55432/ascend"
    migration_database_url: str | None = None
    allowed_origins: list[str] = [
        "http://127.0.0.1:5173",
        "http://127.0.0.1:4173",
        "http://localhost:5173",
        "http://localhost:4173",
    ]
    cookie_secure: bool = True
    session_idle_days: int = 7
    session_absolute_days: int = 30
    upload_dir: str = "./var/uploads"
    max_upload_mb: int = 20
    argon2_profile: Literal["production", "test"] = "production"
    login_ip_limit: int = 30
    login_email_limit: int = 10
    login_window_seconds: int = 900
    sensitive_limit: int = 30
    sensitive_window_seconds: int = 600
    rate_limit_namespace: str = ""
    trusted_proxy_hops: int = 0
    pool_size: int = 10

    @model_validator(mode="after")
    def _guard(self) -> Self:
        if self.env == "production" and not self.cookie_secure:
            raise ValueError("ASCEND_COOKIE_SECURE must stay true in production")
        if not (1 <= self.session_idle_days <= self.session_absolute_days):
            raise ValueError("session idle lifetime must be between 1 day and the absolute lifetime")
        if self.max_upload_mb < 1 or self.max_upload_mb > 200:
            raise ValueError("ASCEND_MAX_UPLOAD_MB must be between 1 and 200")
        return self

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
