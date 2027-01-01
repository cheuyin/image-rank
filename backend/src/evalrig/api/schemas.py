"""Request/response DTOs for the HTTP API."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field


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
    tag: str | None = None
    prompt: str
    version: int
    sample_image_url: str | None = None
    sample_model_slug: str | None = None
    sample_provider_name: str | None = None
    sample_cost_usd: float | None = None
    sample_prompt_version: int | None = None


class PromptCreateRequest(BaseModel):
    # Optional: omitted ids are slugified from the label (deduped server-side).
    id: str | None = Field(default=None, pattern=r"^[a-z0-9][a-z0-9-]*$", max_length=80)
    label: str = Field(min_length=1, max_length=120)
    tag: str | None = Field(default=None, max_length=40)
    prompt: str = Field(min_length=1, max_length=4000)


class PromptUpdateRequest(BaseModel):
    label: str | None = Field(default=None, min_length=1, max_length=120)
    tag: str | None = Field(default=None, max_length=40)
    prompt: str | None = Field(default=None, min_length=1, max_length=4000)


class RunCreateRequest(BaseModel):
    prompt_id: str | None = None
    prompt_text: str | None = None
    aspect_ratio: str = "1:1"
    resolution: str = "1K"
    count: int = Field(default=1, ge=1, le=4)
    model_slugs: list[str] = Field(min_length=1)
    model_params: dict[str, dict[str, str]] = Field(default_factory=dict)


class RunResponse(BaseModel):
    id: str
    status: str
    prompt_id: str | None
    prompt_text: str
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
    max_pairs_per_generation: int | None = Field(default=None, ge=1)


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
    prompt_tag: str | None = None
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


class LeaderboardEntryResponse(BaseModel):
    model_slug: str
    provider_name: str | None
    elo: float | None
    win_rate: float | None
    wins: int
    losses: int
    ties: int
    pairs_rated: int
    rated_images: int
    avg_cost_usd: float | None
    avg_latency_ms: float | None
    refusals: int = 0
    refused_prompts: list[str] = Field(default_factory=list)


class LeaderboardResponse(BaseModel):
    entries: list[LeaderboardEntryResponse]


class RosterEntryResponse(BaseModel):
    id: str
    model_slug: str
    lab: str
    status: str
    seated_at: datetime | None
    created_at: datetime


class RosterSettingsResponse(BaseModel):
    target_size: int
    require_2k: bool
    max_price_usd: float | None


class RosterSettingsUpdateRequest(BaseModel):
    target_size: int | None = Field(default=None, ge=1, le=50)
    require_2k: bool | None = None
    max_price_usd: float | None = Field(default=None, ge=0)


class CatalogModelResponse(BaseModel):
    id: str
    name: str
    lab: str
    input_modalities: list[str]
    supported_resolutions: list[str]
    supports_2k: bool
    price_2k_usd: float | None
    is_token_billed: bool
    roster_status: str | None
    matches_filter: bool


class RosterResponse(BaseModel):
    entries: list[RosterEntryResponse]
    target_size: int
    settings: RosterSettingsResponse


class RosterProposalResponse(BaseModel):
    id: str
    kind: str
    status: str
    model_slug: str
    lab: str
    payload: dict
    created_at: datetime
    decided_at: datetime | None


class RosterSyncResponse(BaseModel):
    discovered: int
    proposals_created: int
    retired: list[str]


class QualifyPreviewResponse(BaseModel):
    proposal_id: str
    model_slug: str
    champion_slug: str | None
    median_slug: str | None
    prompt_ids: list[str]
    prompt_labels: list[str]
    generations: int
    est_cost_usd: float
    expected_votes: int


class ModelOptionsResponse(BaseModel):
    model_slug: str
    provider_slug: str | None
    provider_name: str | None
    supports_aspect_ratio: bool
    aspect_ratios: list[str]
    supports_quality: bool
    qualities: list[str]
    supports_resolution: bool
    resolutions: list[str]
    is_token_billed: bool


class CostEstimateResponse(BaseModel):
    model_slug: str
    estimate_kind: Literal["exact", "range", "historical", "token_rate", "unknown"]
    estimated_cost_usd: float | None
    min_cost_usd: float | None
    max_cost_usd: float | None
    token_rate_usd: float | None
    sample_count: int
    note: str


class TestGenerationCreateRequest(BaseModel):
    model_slug: str
    prompt_text: str = Field(min_length=1, max_length=4000)
    aspect_ratio: str | None = None
    resolution: str | None = None
    quality: str | None = None


class TestGenerationResponse(BaseModel):
    id: str
    model_slug: str
    provider_name: str | None
    prompt_text: str
    aspect_ratio: str | None
    resolution: str | None
    quality: str | None
    status: str
    error: str | None
    width: int | None
    height: int | None
    media_type: str | None
    estimated_cost_usd: float | None
    cost_usd: float | None
    latency_ms: float | None
    provider_generation_id: str | None
    image_url: str | None
    download_url: str | None
    created_at: datetime
    completed_at: datetime | None
    expires_at: datetime



