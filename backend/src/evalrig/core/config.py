"""Application settings, loaded from EVALRIG_* environment variables."""

from functools import lru_cache

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="EVALRIG_", env_file=".env")

    openrouter_api_key: SecretStr | None = None
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    request_timeout_seconds: float = 120.0
    log_level: str = "INFO"


@lru_cache
def get_settings() -> Settings:
    return Settings()
