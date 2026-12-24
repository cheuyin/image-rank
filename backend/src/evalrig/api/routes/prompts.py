"""Prompt bank: list (dev + held-out), add, and edit prompts."""

from fastapi import APIRouter, HTTPException, Request

from evalrig.api.schemas import PromptCreateRequest, PromptResponse, PromptUpdateRequest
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
        prompt=row.prompt,
        held_out=row.held_out,
        version=row.version,
    )


@router.get("/prompts", response_model=list[PromptResponse])
async def list_prompts(request: Request, held_out: bool | None = None) -> list[PromptResponse]:
    rows = request.app.state.prompt_service.list_prompts(held_out)
    return [_prompt_response(row) for row in rows]


@router.post("/prompts", response_model=PromptResponse, status_code=201)
async def create_prompt(payload: PromptCreateRequest, request: Request) -> PromptResponse:
    try:
        row = request.app.state.prompt_service.create_prompt(
            PromptInput(
                id=payload.id,
                label=payload.label,
                prompt=payload.prompt,
                held_out=payload.held_out,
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
            PromptPatch(label=payload.label, prompt=payload.prompt, held_out=payload.held_out),
        )
    except PromptNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PromptValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _prompt_response(row)
