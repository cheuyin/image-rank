"""Request/response DTOs for the HTTP API."""

from datetime import datetime

from pydantic import BaseModel, Field

from evalrig.storage.models import Category


class HealthResponse(BaseModel):
    status: str
    service: str


class ImageModelResponse(BaseModel):
    id: str
    name: str
    supports_seed: bool
    input_modalities: list[str]


class PromptResponse(BaseModel):
    id: str
    label: str
    category: str
    prompt: str
    held_out: bool
    version: int


class RunCreateRequest(BaseModel):
    prompt_id: str | None = None
    prompt_text: str | None = None
    category: Category | None = None
    aspect_ratio: str = "1:1"
    resolution: str = "1K"
    seed: int | None = Field(default=None, ge=0)
    count: int = Field(default=1, ge=1, le=4)
    model_slugs: list[str] = Field(min_length=1)


class RunResponse(BaseModel):
    id: str
    status: str
    prompt_id: str | None
    prompt_text: str
    category: str
    aspect_ratio: str
    resolution: str
    seed: int | None
    count: int
    model_slugs: list[str]
    total_cost_usd: float
    error: str | None
    created_at: datetime
    completed_at: datetime | None


class GenerationResponse(BaseModel):
    id: str
    run_id: str
    model_slug: str
    provider_name: str | None
    prompt_text: str
    category: str
    aspect_ratio: str | None
    resolution: str | None
    width: int | None
    height: int | None
    seed_used: int | None
    media_type: str | None
    cost_usd: float
    latency_ms: float | None
    image_url: str
    created_at: datetime
