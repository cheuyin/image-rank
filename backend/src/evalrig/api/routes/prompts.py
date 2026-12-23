"""GET /api/prompts: the versioned prompt bank (dev + held-out)."""

from fastapi import APIRouter, Request

from evalrig.api.schemas import PromptResponse

router = APIRouter(tags=["prompts"])


@router.get("/prompts", response_model=list[PromptResponse])
async def list_prompts(request: Request, held_out: bool | None = None) -> list[PromptResponse]:
    rows = request.app.state.prompt_service.list_prompts(held_out)
    return [
        PromptResponse(
            id=row.id,
            label=row.label,
            category=row.category.value,
            prompt=row.prompt,
            held_out=row.held_out,
            version=row.version,
        )
        for row in rows
    ]
