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
    database_url: str = "sqlite:///./data/image-rank.db"
    data_dir: str = "data"
    prompts_seed_path: str = "prompts.jsonl"
    prompt_sample_model: str = "meta/muse-image-2"
    # Abort a run once cumulative spend passes this cap (USD); None = uncapped.
    generation_budget_usd: float | None = None
    # Max blind pairs per generation in a run (None = full round-robin).
    max_pairs_per_generation: int | None = 2
    # Rolling retention window for direct test generations on the Generate page.
    test_image_retention_days: int = 7
    # In-memory TTL cache for per-model OpenRouter endpoint metadata.
    test_image_options_cache_ttl_seconds: int = 300


@lru_cache
def get_settings() -> Settings:
    return Settings()
