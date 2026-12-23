"""Shared fake image provider: deterministic bytes, configurable endpoints."""

import base64

import pytest

from evalrig.providers.base import (
    EndpointInfo,
    GeneratedImage,
    GenerationRequest,
    GenerationResult,
    ImageModelInfo,
    ProviderError,
)

TINY_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII="
)

ENDPOINTS: dict[str, list[EndpointInfo]] = {
    "m/a": [
        EndpointInfo("pin-a", "Provider A", frozenset({"seed", "resolution", "aspect_ratio"}), 0.05)
    ],
    "m/b": [EndpointInfo("pin-b", "Provider B", frozenset({"aspect_ratio"}), 0.04)],
    "m/fail": [EndpointInfo("pin-fail", "Provider F", frozenset(), 0.01)],
}


class FakeImageProvider:
    def __init__(self) -> None:
        self.requests: list[GenerationRequest] = []
        self._counter = 0

    @property
    def name(self) -> str:
        return "fake"

    async def list_image_models(self) -> list[ImageModelInfo]:
        return []

    async def list_model_endpoints(self, model_id: str) -> list[EndpointInfo]:
        return ENDPOINTS.get(model_id, [])

    async def generate(self, request: GenerationRequest) -> GenerationResult:
        self.requests.append(request)
        if request.model == "m/fail":
            raise ProviderError("provider boom", status_code=502)
        self._counter += 1
        cost = ENDPOINTS[request.model][0].cost_usd or 0.0
        data = TINY_PNG + f"-{self._counter}".encode()
        return GenerationResult(
            images=(GeneratedImage(data=data, media_type="image/png", width=1, height=1),),
            model=request.model,
            provider_name="FakeProvider",
            generation_id=f"gen-{self._counter}",
            cost_usd=cost,
            latency_ms=12.0,
        )


@pytest.fixture
def fake_provider() -> FakeImageProvider:
    return FakeImageProvider()
