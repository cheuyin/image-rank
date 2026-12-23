"""Provider contract: domain types + the ImageProvider protocol.

Vendor-specific request/response shapes never appear here; adapters translate.
"""

from dataclasses import dataclass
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
    seed: int | None = None
    n: int = 1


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
    supports_seed: bool = False
    input_modalities: tuple[str, ...] = ()


@runtime_checkable
class ImageProvider(Protocol):
    """Minimal surface the rest of the app needs from an image vendor."""

    @property
    def name(self) -> str: ...

    async def list_image_models(self) -> list[ImageModelInfo]: ...

    async def generate(self, request: GenerationRequest) -> GenerationResult: ...
