"""Request/response DTOs for the HTTP API."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from evalrig.storage.models import Category


class HealthResponse(BaseModel):
    status: str
    service: str


class ImageModelResponse(BaseModel):
    id: str
    name: str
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
    media_type: str | None
    cost_usd: float
    latency_ms: float | None
    image_url: str
    created_at: datetime


class EvalPairCreateRequest(BaseModel):
    generation_a_id: str
    generation_b_id: str


class EvalPairsFromRunRequest(BaseModel):
    run_id: str


class EvalVoteRequest(BaseModel):
    # Presented terms: "A" prefers the left image, "B" the right.
    vote: Literal["A", "B", "tie", "both-bad"]
    reason_codes: list[Annotated[str, Field(max_length=64)]] = Field(
        default_factory=list, max_length=12
    )
    note: str = Field(default="", max_length=2000)


class EvalSideResponse(BaseModel):
    generation_id: str
    image_url: str
    width: int | None
    height: int | None
    resolution: str | None
    run_id: str


class EvalPairResponse(BaseModel):
    """Blind by construction: no model, provider, or cost before a vote."""

    id: str
    prompt_text: str
    category: str
    aspect_ratio: str
    left: EvalSideResponse
    right: EvalSideResponse


class EvalRevealSide(BaseModel):
    model_slug: str
    provider_name: str | None
    cost_usd: float


class EvalVoteResponse(BaseModel):
    pair_id: str
    vote: str
    reason_codes: list[str]
    note: str
    left: EvalRevealSide
    right: EvalRevealSide


class CategoryStandingResponse(BaseModel):
    category: str
    elo: float | None
    win_rate: float | None
    pairs_rated: int
    wins: int
    losses: int
    ties: int


class LeaderboardEntryResponse(BaseModel):
    model_slug: str
    provider_name: str | None
    elo: float | None
    win_rate: float | None
    pairs_rated: int
    rated_images: int
    avg_cost_usd: float | None
    avg_latency_ms: float | None
    categories: list[CategoryStandingResponse]


class LeaderboardResponse(BaseModel):
    entries: list[LeaderboardEntryResponse]
    category_pairs: dict[str, int]
