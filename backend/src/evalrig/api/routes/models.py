"""GET /api/models — image models from the configured provider."""

from fastapi import APIRouter, HTTPException, Request

from evalrig.api.schemas import ImageModelResponse
from evalrig.providers.base import ImageProvider, ProviderError

router = APIRouter(tags=["models"])


def get_image_provider(request: Request) -> ImageProvider:
    return request.app.state.image_provider


@router.get("/models", response_model=list[ImageModelResponse])
async def list_models(request: Request) -> list[ImageModelResponse]:
    provider = get_image_provider(request)
    try:
        models = await provider.list_image_models()
    except ProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return [
        ImageModelResponse(
            id=m.id,
            name=m.name,
            supports_seed=m.supports_seed,
            input_modalities=list(m.input_modalities),
        )
        for m in models
    ]
