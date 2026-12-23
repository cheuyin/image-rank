"""FastAPI app factory.

Accepts injected settings/provider/session factory so tests run isolated
(temp SQLite, fake provider, no network). Wiring only; routes own HTTP.
"""

from pathlib import Path

from fastapi import FastAPI
from sqlalchemy.orm import sessionmaker

from evalrig.api.routes import health, models, prompts
from evalrig.core.config import Settings
from evalrig.providers.base import ImageProvider
from evalrig.providers.openrouter import OpenRouterProvider
from evalrig.services.prompt_service import PromptService
from evalrig.storage.database import make_session_factory


def create_app(
    settings: Settings | None = None,
    image_provider: ImageProvider | None = None,
    session_factory: sessionmaker | None = None,
) -> FastAPI:
    settings = settings or Settings()
    provider = image_provider or OpenRouterProvider(settings)
    factory = session_factory or make_session_factory(settings)

    prompt_service = PromptService(factory, Path(settings.prompts_seed_path))
    prompt_service.ensure_seeded()

    app = FastAPI(title="LensBench")
    app.state.settings = settings
    app.state.image_provider = provider
    app.state.session_factory = factory
    app.state.prompt_service = prompt_service
    app.include_router(health.router, prefix="/api")
    app.include_router(models.router, prefix="/api")
    app.include_router(prompts.router, prefix="/api")
    return app
