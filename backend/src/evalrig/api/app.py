"""FastAPI app factory.

Accepts injected settings/provider so tests run with fakes and no network.
This module wires only; routes own HTTP behaviour.
"""

from fastapi import FastAPI

from evalrig.api.routes import health, models
from evalrig.core.config import Settings
from evalrig.providers.base import ImageProvider
from evalrig.providers.openrouter import OpenRouterProvider


def create_app(
    settings: Settings | None = None, image_provider: ImageProvider | None = None
) -> FastAPI:
    settings = settings or Settings()
    provider = image_provider or OpenRouterProvider(settings)

    app = FastAPI(title="image-eval-rig")
    app.state.settings = settings
    app.state.image_provider = provider
    app.include_router(health.router, prefix="/api")
    app.include_router(models.router, prefix="/api")
    return app
