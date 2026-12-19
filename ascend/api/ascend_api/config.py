from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings, read from ASCEND_* environment variables."""

    model_config = SettingsConfigDict(env_prefix="ASCEND_", env_file=".env", extra="ignore")

    # The app connects as a non-superuser role without BYPASSRLS.
    database_url: str = "postgresql+psycopg://ascend_app:ascend_app_dev@127.0.0.1:5432/ascend"
    # Secure cookies need HTTPS. Only local development may turn this off.
    cookie_secure: bool = True
    session_ttl_hours: int = 12
    allowed_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    login_max_attempts: int = 5
    login_window_seconds: int = 300


@lru_cache
def get_settings() -> Settings:
    return Settings()
