"""Generation runs: create (queued, background execution), poll, list
generations, and serve stored image bytes by content-hash filename."""

import re
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from fastapi.responses import FileResponse

from evalrig.api.schemas import GenerationResponse, RunCreateRequest, RunResponse
from evalrig.services.generation_service import GenerationRecord, RunInput, RunRecord
from evalrig.storage.models import Category
from evalrig.storage.repositories import PromptRepository

router = APIRouter(tags=["generations"])

_FILENAME_RE = re.compile(r"^[a-f0-9]{64}\.(png|jpg|jpeg|webp|svg|gif)$")


def _run_response(record: RunRecord) -> RunResponse:
    return RunResponse(
        id=record.id,
        status=record.status,
        prompt_id=record.prompt_id,
        prompt_text=record.prompt_text,
        category=record.category,
        aspect_ratio=record.aspect_ratio,
        resolution=record.resolution,
        count=record.count,
        model_slugs=record.model_slugs,
        total_cost_usd=record.total_cost_usd,
        error=record.error,
        created_at=record.created_at,
        completed_at=record.completed_at,
    )


def _generation_response(record: GenerationRecord) -> GenerationResponse:
    return GenerationResponse(
        id=record.id,
        run_id=record.run_id,
        model_slug=record.model_slug,
        provider_name=record.provider_name,
        prompt_text=record.prompt_text,
        category=record.category,
        aspect_ratio=record.aspect_ratio,
        resolution=record.resolution,
        width=record.width,
        height=record.height,
        media_type=record.media_type,
        cost_usd=record.cost_usd,
        latency_ms=record.latency_ms,
        image_url=f"/api/images/{record.image_filename}",
        created_at=record.created_at,
    )


@router.post("/runs", response_model=RunResponse, status_code=202)
async def create_run(
    payload: RunCreateRequest, request: Request, background: BackgroundTasks
) -> RunResponse:
    service = request.app.state.generation_service
    prompt_text = payload.prompt_text
    category = payload.category
    prompt_id = payload.prompt_id

    if prompt_id is not None:
        with request.app.state.session_factory() as session:
            prompt_row = PromptRepository(session).get(prompt_id)
            if prompt_row is None:
                raise HTTPException(status_code=404, detail=f"prompt not found: {prompt_id}")
            prompt_text = prompt_row.prompt
            category = prompt_row.category
    if not prompt_text or not prompt_text.strip():
        raise HTTPException(
            status_code=422, detail="prompt_id or non-empty prompt_text is required"
        )
    if category is None:
        raise HTTPException(status_code=422, detail="category is required for custom prompts")
    if not isinstance(category, Category):
        category = Category(category)

    record = service.create_run(
        RunInput(
            prompt_text=prompt_text,
            prompt_id=prompt_id,
            category=category,
            aspect_ratio=payload.aspect_ratio,
            resolution=payload.resolution,
            count=payload.count,
            model_slugs=list(payload.model_slugs),
        )
    )
    background.add_task(service.execute_run, record.id)
    return _run_response(record)


@router.get("/runs", response_model=list[RunResponse])
async def list_runs(request: Request, limit: int = 20) -> list[RunResponse]:
    records = request.app.state.generation_service.list_runs(limit=limit)
    return [_run_response(r) for r in records]


@router.get("/runs/{run_id}", response_model=RunResponse)
async def get_run(run_id: str, request: Request) -> RunResponse:
    record = request.app.state.generation_service.get_run(run_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"run not found: {run_id}")
    return _run_response(record)


@router.get("/generations", response_model=list[GenerationResponse])
async def list_generations(
    request: Request, run_id: str | None = None, limit: int = 100
) -> list[GenerationResponse]:
    records = request.app.state.generation_service.list_generations(run_id=run_id, limit=limit)
    return [_generation_response(r) for r in records]


@router.get("/images/{filename}")
async def get_image(filename: str, request: Request):
    if not _FILENAME_RE.fullmatch(filename):
        raise HTTPException(status_code=404, detail="image not found")
    path: Path = request.app.state.generation_service.image_dir / filename
    if not path.is_file():
        raise HTTPException(status_code=404, detail="image not found")
    return FileResponse(path)
