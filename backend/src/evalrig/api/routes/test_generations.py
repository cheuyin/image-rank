"""Direct test generation routes for the Generate page."""

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse

from evalrig.api.schemas import (
    CostEstimateResponse,
    ModelOptionsResponse,
    TestGenerationCreateRequest,
    TestGenerationResponse,
)
from evalrig.providers.base import ProviderError
from evalrig.services.test_generation_service import (
    TestGenerationConflictError,
    TestGenerationInput,
    TestGenerationNotFoundError,
    TestGenerationRecord,
    TestGenerationService,
    TestGenerationValidationError,
)

router = APIRouter(tags=["test-generations"])


def _service(request: Request) -> TestGenerationService:
    return request.app.state.test_generation_service


def _provider_http_status(exc: ProviderError) -> int:
    if exc.status_code in (400, 402, 429):
        return exc.status_code
    return 502


def _response(record: TestGenerationRecord) -> TestGenerationResponse:
    image_url = f"/api/test-images/{record.image_filename}" if record.image_filename else None
    download_url = f"{image_url}?download=1" if image_url else None
    return TestGenerationResponse(
        id=record.id,
        model_slug=record.model_slug,
        provider_name=record.provider_name,
        prompt_text=record.prompt_text,
        aspect_ratio=record.aspect_ratio,
        resolution=record.resolution,
        quality=record.quality,
        status=record.status,
        error=record.error,
        width=record.width,
        height=record.height,
        media_type=record.media_type,
        estimated_cost_usd=record.estimated_cost_usd,
        cost_usd=record.cost_usd,
        latency_ms=record.latency_ms,
        provider_generation_id=record.provider_generation_id,
        image_url=image_url,
        download_url=download_url,
        created_at=record.created_at,
        completed_at=record.completed_at,
        expires_at=record.expires_at,
    )


@router.get("/models/options", response_model=ModelOptionsResponse)
async def get_model_options(
    request: Request,
    model: str = Query(..., min_length=1),
    refresh: bool = Query(default=False),
) -> ModelOptionsResponse:
    try:
        options = await _service(request).get_model_options(model, refresh=refresh)
    except TestGenerationValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ProviderError as exc:
        raise HTTPException(status_code=_provider_http_status(exc), detail=str(exc)) from exc
    return ModelOptionsResponse(
        model_slug=options.model_slug,
        provider_slug=options.provider_slug,
        provider_name=options.provider_name,
        supports_aspect_ratio=options.supports_aspect_ratio,
        aspect_ratios=list(options.aspect_ratios),
        supports_quality=options.supports_quality,
        qualities=list(options.qualities),
        supports_resolution=options.supports_resolution,
        resolutions=list(options.resolutions),
        is_token_billed=options.is_token_billed,
    )


@router.get("/models/estimate", response_model=CostEstimateResponse)
async def get_model_estimate(
    request: Request,
    model: str = Query(..., min_length=1),
    quality: str | None = Query(default=None),
    resolution: str | None = Query(default=None),
    aspect_ratio: str | None = Query(default=None),
) -> CostEstimateResponse:
    try:
        estimate = await _service(request).estimate_cost(
            model,
            quality=quality,
            resolution=resolution,
            aspect_ratio=aspect_ratio,
        )
    except TestGenerationValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ProviderError as exc:
        raise HTTPException(status_code=_provider_http_status(exc), detail=str(exc)) from exc
    return CostEstimateResponse(
        model_slug=estimate.model_slug,
        estimate_kind=estimate.estimate_kind,
        estimated_cost_usd=estimate.estimated_cost_usd,
        min_cost_usd=estimate.min_cost_usd,
        max_cost_usd=estimate.max_cost_usd,
        token_rate_usd=estimate.token_rate_usd,
        sample_count=estimate.sample_count,
        note=estimate.note,
    )


@router.post("/test-generations", response_model=TestGenerationResponse, status_code=202)
async def create_test_generation(
    payload: TestGenerationCreateRequest,
    request: Request,
    background: BackgroundTasks,
) -> TestGenerationResponse:
    service = _service(request)
    try:
        record = await service.enqueue(
            TestGenerationInput(
                model_slug=payload.model_slug,
                prompt_text=payload.prompt_text,
                aspect_ratio=payload.aspect_ratio,
                resolution=payload.resolution,
                quality=payload.quality,
            )
        )
    except TestGenerationValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ProviderError as exc:
        raise HTTPException(status_code=_provider_http_status(exc), detail=str(exc)) from exc
    background.add_task(service.execute, record.id)
    return _response(record)


@router.get("/test-generations", response_model=list[TestGenerationResponse])
async def list_test_generations(
    request: Request,
    limit: int = Query(default=100, ge=1, le=500),
) -> list[TestGenerationResponse]:
    records = _service(request).list_recent(limit=limit)
    return [_response(record) for record in records]


@router.get("/test-generations/{generation_id}", response_model=TestGenerationResponse)
async def get_test_generation(generation_id: str, request: Request) -> TestGenerationResponse:
    record = _service(request).get(generation_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"test generation not found: {generation_id}")
    return _response(record)


@router.delete("/test-generations/{generation_id}", status_code=204)
async def delete_test_generation(generation_id: str, request: Request) -> Response:
    try:
        _service(request).delete(generation_id)
    except TestGenerationNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except TestGenerationConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return Response(status_code=204)


@router.get("/test-images/{filename}")
async def get_test_image(
    filename: str,
    request: Request,
    download: bool = Query(default=False),
):
    service = _service(request)
    path = service.resolve_image_path(filename)
    if path is None:
        raise HTTPException(status_code=404, detail="image not found")
    if download:
        return FileResponse(path, filename=service.build_download_filename(filename))
    return FileResponse(path)
