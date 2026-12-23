"""OpenRouter adapter tests via httpx.MockTransport — fully offline."""

import asyncio
import json

import httpx
import pytest

from evalrig.core.config import Settings
from evalrig.providers.base import GenerationRequest, ProviderError
from evalrig.providers.openrouter import OpenRouterProvider

TINY_PNG_B64 = (
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII="
)


def _handler(request: httpx.Request) -> httpx.Response:
    if request.url.path.endswith("/images/models"):
        return httpx.Response(
            200,
            json={
                "data": [
                    {
                        "id": "bytedance-seed/seedream-4.5",
                        "name": "Seedream 4.5",
                        "architecture": {"input_modalities": ["text", "image"]},
                        "supported_parameters": {
                            "seed": {"type": "integer"},
                            "resolution": {"type": "enum"},
                        },
                    },
                    {
                        "id": "some/model-no-seed",
                        "name": "No Seed",
                        "architecture": {"input_modalities": ["text"]},
                        "supported_parameters": {},
                    },
                ]
            },
        )
    if request.url.path.endswith("/images"):
        body = json.loads(request.content)
        assert body["model"] == "bytedance-seed/seedream-4.5"
        assert body["response_format"] == "b64_json"
        assert body["seed"] == 42
        return httpx.Response(
            200,
            headers={"X-Generation-Id": "gen-123", "X-Provider-Name": "Bytedance"},
            json={"data": [{"b64_json": TINY_PNG_B64}], "usage": {"cost": 0.04}},
        )
    return httpx.Response(404, json={"error": "unexpected path"})


def _provider() -> OpenRouterProvider:
    return OpenRouterProvider(Settings(), transport=httpx.MockTransport(_handler))


def test_list_image_models_parses_capabilities() -> None:
    models = asyncio.run(_provider().list_image_models())
    assert [m.id for m in models] == ["bytedance-seed/seedream-4.5", "some/model-no-seed"]
    assert models[0].supports_seed is True
    assert models[0].input_modalities == ("text", "image")
    assert models[1].supports_seed is False


def test_generate_captures_provenance_and_dimensions() -> None:
    result = asyncio.run(
        _provider().generate(
            GenerationRequest(model="bytedance-seed/seedream-4.5", prompt="a red panda", seed=42)
        )
    )
    assert len(result.images) == 1
    assert result.images[0].width == 1
    assert result.images[0].height == 1
    assert result.provider_name == "Bytedance"
    assert result.generation_id == "gen-123"
    assert result.cost_usd == 0.04
    assert result.latency_ms is not None


def test_http_error_raises_provider_error() -> None:
    def failing(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"error": "bad model"})

    provider = OpenRouterProvider(Settings(), transport=httpx.MockTransport(failing))
    with pytest.raises(ProviderError) as excinfo:
        asyncio.run(provider.list_image_models())
    assert excinfo.value.status_code == 400
