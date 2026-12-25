"""Prompt bank: list, add, and edit prompts."""

from fastapi import APIRouter, HTTPException, Request

from evalrig.api.schemas import PromptCreateRequest, PromptResponse, PromptUpdateRequest
from evalrig.providers.base import ProviderError
from evalrig.services.prompt_service import (
    PromptConflictError,
    PromptInput,
    PromptNotFoundError,
    PromptPatch,
    PromptValidationError,
)
from evalrig.storage.models import PromptRow

router = APIRouter(tags=["prompts"])


def _prompt_response(row: PromptRow) -> PromptResponse:
    return PromptResponse(
        id=row.id,
        label=row.label,
        tag=row.tag,
        prompt=row.prompt,
        version=row.version,
        sample_image_url=f"/api/images/{row.sample_image_path}" if row.sample_image_path else None,
        sample_model_slug=row.sample_model_slug,
        sample_provider_name=row.sample_provider_name,
        sample_cost_usd=row.sample_cost_usd,
        sample_prompt_version=row.sample_prompt_version,
    )


@router.get("/prompts", response_model=list[PromptResponse])
async def list_prompts(request: Request) -> list[PromptResponse]:
    rows = request.app.state.prompt_service.list_prompts()
    return [_prompt_response(row) for row in rows]


@router.post("/prompts", response_model=PromptResponse, status_code=201)
async def create_prompt(payload: PromptCreateRequest, request: Request) -> PromptResponse:
    try:
        row = request.app.state.prompt_service.create_prompt(
            PromptInput(
                id=payload.id,
                label=payload.label,
                tag=payload.tag,
                prompt=payload.prompt,
            )
        )
    except PromptConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except PromptValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _prompt_response(row)


@router.patch("/prompts/{prompt_id}", response_model=PromptResponse)
async def update_prompt(
    prompt_id: str, payload: PromptUpdateRequest, request: Request
) -> PromptResponse:
    try:
        row = request.app.state.prompt_service.update_prompt(
            prompt_id,
            PromptPatch(
                label=payload.label,
                prompt=payload.prompt,
                tag=payload.tag,
                update_tag="tag" in payload.model_fields_set,
            ),
        )
    except PromptNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PromptValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _prompt_response(row)


@router.post("/prompts/{prompt_id}/sample", response_model=PromptResponse)
async def generate_prompt_sample(prompt_id: str, request: Request) -> PromptResponse:
    try:
        row = await request.app.state.prompt_service.generate_sample(prompt_id)
    except PromptNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return _prompt_response(row)
