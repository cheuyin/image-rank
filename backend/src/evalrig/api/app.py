"""FastAPI app factory.

Accepts injected settings/provider/session factory so tests run isolated
(temp SQLite, fake provider, no network). Wiring only; routes own HTTP.
"""

from pathlib import Path

from fastapi import FastAPI
from sqlalchemy.orm import sessionmaker

from evalrig.api.routes import eval as eval_routes
from evalrig.api.routes import (
    generations,
    health,
    leaderboard,
    models,
    prompts,
    roster,
    test_generations,
)
from evalrig.core.config import Settings
from evalrig.providers.base import ImageProvider
from evalrig.providers.openrouter import OpenRouterProvider
from evalrig.services.eval_service import EvalService
from evalrig.services.generation_service import GenerationService
from evalrig.services.prompt_service import PromptService
from evalrig.services.roster_service import RosterService
from evalrig.services.stats_service import StatsService
from evalrig.services.test_generation_service import TestGenerationService
from evalrig.storage.database import make_session_factory


def create_app(
    settings: Settings | None = None,
    image_provider: ImageProvider | None = None,
    session_factory: sessionmaker | None = None,
) -> FastAPI:
    settings = settings or Settings()
    provider = image_provider or OpenRouterProvider(settings)
    factory = session_factory or make_session_factory(settings)

    prompt_service = PromptService(
        factory,
        Path(settings.prompts_seed_path),
        provider=provider,
        image_dir=Path(settings.data_dir) / "images",
        sample_model=settings.prompt_sample_model,
    )
    prompt_service.ensure_seeded()
    eval_service = EvalService(
        factory, max_pairs_per_generation=settings.max_pairs_per_generation
    )
    generation_service = GenerationService(
        factory,
        provider,
        Path(settings.data_dir) / "images",
        budget_usd=settings.generation_budget_usd,
        eval_service=eval_service,
    )
    test_generation_service = TestGenerationService(
        factory,
        provider,
        Path(settings.data_dir) / "test_images",
        retention_days=settings.test_image_retention_days,
        options_cache_ttl_seconds=settings.test_image_options_cache_ttl_seconds,
    )
    test_generation_service.startup_maintenance()

    app = FastAPI(title="Image Rank")
    app.state.settings = settings
    app.state.image_provider = provider
    app.state.session_factory = factory
    app.state.prompt_service = prompt_service
    app.state.generation_service = generation_service
    app.state.test_generation_service = test_generation_service
    app.state.eval_service = eval_service
    app.state.stats_service = StatsService(factory)
    app.state.roster_service = RosterService(factory, provider, generation_service)
    app.include_router(health.router, prefix="/api")
    app.include_router(models.router, prefix="/api")
    app.include_router(prompts.router, prefix="/api")
    app.include_router(generations.router, prefix="/api")
    app.include_router(test_generations.router, prefix="/api")
    app.include_router(eval_routes.router, prefix="/api")
    app.include_router(leaderboard.router, prefix="/api")
    app.include_router(roster.router, prefix="/api")
    return app
