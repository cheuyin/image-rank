"""Provider contract: domain types + the ImageProvider protocol.

Vendor-specific request/response shapes never appear here; adapters translate.
"""

from dataclasses import dataclass, field
from typing import Protocol, runtime_checkable


class ProviderError(Exception):
    """A provider call failed (HTTP error, malformed response, missing key)."""

    def __init__(self, message: str, *, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


@dataclass(frozen=True)
class GenerationRequest:
    model: str
    prompt: str
    aspect_ratio: str | None = None
    resolution: str | None = None
    quality: str | None = None
    n: int = 1
    # Provider pinning for reproducible runs: restrict to these provider
    # slugs and (by default when pinned) disable fallback retries.
    provider_only: tuple[str, ...] = ()
    allow_fallbacks: bool = True


@dataclass(frozen=True)
class GeneratedImage:
    data: bytes
    media_type: str | None = None
    width: int | None = None
    height: int | None = None


@dataclass(frozen=True)
class GenerationResult:
    images: tuple[GeneratedImage, ...]
    model: str
    provider_name: str | None = None
    generation_id: str | None = None
    cost_usd: float | None = None
    latency_ms: float | None = None


@dataclass(frozen=True)
class ImageModelInfo:
    id: str
    name: str
    input_modalities: tuple[str, ...] = ()
    supported_resolutions: tuple[str, ...] = ()


@dataclass(frozen=True)
class PricingRow:
    """One billing line item from an endpoint's pricing schedule."""

    billable: str  # what is charged (e.g. "output_image", "input_text", "input_image")
    unit: str | None  # billing unit (e.g. "image" or "token")
    cost_usd: float  # USD price per unit
    variant: str | None = None  # optional tier label (e.g. "low_2k", "high_4k"), None if flat


@dataclass(frozen=True)
class EndpointInfo:
    """One provider endpoint serving a model: capabilities + headline price."""

    provider_slug: str
    provider_name: str | None
    supported_parameters: frozenset[str]
    cost_usd: float | None = None
    price_2k_usd: float | None = None
    is_token_billed: bool = False
    # Enum choices per supported parameter (e.g. quality, resolution, aspect_ratio).
    parameter_values: dict[str, tuple[str, ...]] = field(default_factory=dict)
    # Full per-endpoint pricing schedule for estimating cost across settings.
    pricing_rows: tuple[PricingRow, ...] = ()


@runtime_checkable
class ImageProvider(Protocol):
    """Minimal surface the rest of the app needs from an image vendor."""

    @property
    def name(self) -> str: ...

    async def list_image_models(self) -> list[ImageModelInfo]: ...

    async def list_model_endpoints(self, model_id: str) -> list[EndpointInfo]: ...

    async def generate(self, request: GenerationRequest) -> GenerationResult: ...
