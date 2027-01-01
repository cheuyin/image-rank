"""OpenRouter adapter tests via httpx.MockTransport: fully offline."""

import asyncio
import json

import httpx
import pytest

from evalrig.core.config import Settings
from evalrig.providers.base import GenerationRequest, PricingRow, ProviderError
from evalrig.providers.openrouter import OpenRouterProvider, _dimensions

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
    assert models[0].input_modalities == ("text", "image")


def test_generate_captures_provenance_and_dimensions() -> None:
    result = asyncio.run(
        _provider().generate(
            GenerationRequest(model="bytedance-seed/seedream-4.5", prompt="a red panda")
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


def test_generate_forwards_quality_when_set() -> None:
    seen_bodies: list[dict] = []

    def capturing(request: httpx.Request) -> httpx.Response:
        seen_bodies.append(json.loads(request.content))
        return httpx.Response(
            200,
            headers={"X-Generation-Id": "gen-q", "X-Provider-Name": "BFL"},
            json={"data": [{"b64_json": TINY_PNG_B64}], "usage": {"cost": 0.03}},
        )

    provider = OpenRouterProvider(Settings(), transport=httpx.MockTransport(capturing))
    asyncio.run(
        provider.generate(
            GenerationRequest(
                model="black-forest-labs/flux-3-1-image",
                prompt="test",
                resolution="2K",
                quality="low",
            )
        )
    )
    assert seen_bodies[0]["quality"] == "low"
    assert seen_bodies[0]["resolution"] == "2K"


def test_dimensions_parses_webp_variants() -> None:
    # VP8X: 1840x1376 (matches real meta/muse-image-2 output)
    vp8x = (
        b"RIFF\x1c\x00\x00\x00WEBPVP8X"
        b"\x0a\x00\x00\x00\x04\x00\x00\x00"
        + (1840 - 1).to_bytes(3, "little")
        + (1376 - 1).to_bytes(3, "little")
    )
    assert _dimensions(vp8x) == (1840, 1376)

    # VP8L: 640x480
    bits = (640 - 1) | ((480 - 1) << 14)
    vp8l = b"RIFF\x14\x00\x00\x00WEBPVP8L\x08\x00\x00\x00\x2f" + bits.to_bytes(4, "little")
    assert _dimensions(vp8l) == (640, 480)

    # VP8 (lossy): 1024x768
    vp8 = (
        b"RIFF\x1a\x00\x00\x00WEBPVP8 \x0e\x00\x00\x00"
        b"\x00\x00\x00\x9d\x01\x2a"
        + (1024).to_bytes(2, "little")
        + (768).to_bytes(2, "little")
    )
    assert _dimensions(vp8) == (1024, 768)


def test_list_model_endpoints_parses_2k_variant_and_token_billing() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/bfl/flux/endpoints"):
            return httpx.Response(
                200,
                json={
                    "endpoints": [
                        {
                            "provider_slug": "bfl",
                            "provider_name": "BFL",
                            "supported_parameters": {"resolution": {}, "quality": {}},
                            "pricing": [
                                {
                                    "billable": "output_image",
                                    "unit": "image",
                                    "cost_usd": 0.01125,
                                    "variant": "low_1k",
                                },
                                {
                                    "billable": "output_image",
                                    "unit": "image",
                                    "cost_usd": 0.03,
                                    "variant": "low_2k",
                                },
                                {
                                    "billable": "output_image",
                                    "unit": "image",
                                    "cost_usd": 0.045,
                                    "variant": "high_2k",
                                },
                            ],
                        }
                    ]
                },
            )
        return httpx.Response(
            200,
            json={
                "endpoints": [
                    {
                        "provider_slug": "minimax",
                        "provider_name": "MiniMax",
                        "supported_parameters": {"resolution": {}},
                        "pricing": [
                            {
                                "billable": "output_image",
                                "unit": "token",
                                "cost_usd": 0.0000038,
                            }
                        ],
                    }
                ]
            },
        )

    provider = OpenRouterProvider(Settings(), transport=httpx.MockTransport(handler))
    bfl = asyncio.run(provider.list_model_endpoints("bfl/flux"))
    assert bfl[0].price_2k_usd == 0.03
    assert bfl[0].is_token_billed is False

    mm = asyncio.run(provider.list_model_endpoints("minimax/h3"))
    assert mm[0].price_2k_usd is None
    assert mm[0].is_token_billed is True


def test_list_model_endpoints_parses_param_values_and_pricing_rows() -> None:
    payloads = {
        "/meta/muse-image-2/endpoints": {
            "endpoints": [
                {
                    "provider_slug": "meta",
                    "provider_name": "Meta",
                    "supported_parameters": {
                        "resolution": {"type": "enum", "values": ["1K", "2K"]},
                        "aspect_ratio": {"type": "enum", "values": ["1:1", "4:3", "16:9"]},
                        "n": {"type": "range", "min": 1, "max": 10},
                        "size": {"type": "boolean"},
                    },
                    "pricing": [
                        {"billable": "output_image", "unit": "image", "cost_usd": 0.01},
                    ],
                }
            ]
        },
        "/black-forest-labs/flux-3-1-image/endpoints": {
            "endpoints": [
                {
                    "provider_slug": "black-forest-labs",
                    "provider_name": "Black Forest Labs",
                    "supported_parameters": {
                        "resolution": {"type": "enum", "values": ["1K", "2K", "4K"]},
                        "aspect_ratio": {"type": "enum", "values": ["1:1", "4:3"]},
                        "quality": {"type": "enum", "values": ["low", "high"]},
                        "n": {"type": "range", "min": 1, "max": 1},
                    },
                    "pricing": [
                        {
                            "billable": "output_image",
                            "unit": "image",
                            "cost_usd": 0.015,
                            "variant": "low_1k",
                        },
                        {
                            "billable": "output_image",
                            "unit": "image",
                            "cost_usd": 0.04,
                            "variant": "low_2k",
                        },
                        {
                            "billable": "output_image",
                            "unit": "image",
                            "cost_usd": 0.28,
                            "variant": "high_4k",
                        },
                    ],
                }
            ]
        },
        "/openai/gpt-image-2.6-sunburst/endpoints": {
            "endpoints": [
                {
                    "provider_slug": "openai",
                    "provider_name": "OpenAI",
                    "supported_parameters": {
                        "aspect_ratio": {"type": "enum", "values": ["1:1", "3:2", "4:3"]},
                        "quality": {
                            "type": "enum",
                            "values": ["auto", "low", "medium", "high"],
                        },
                        "empty_enum": {"type": "enum", "values": []},
                    },
                    "pricing": [
                        {"billable": "input_text", "unit": "token", "cost_usd": 0.000005},
                        {"billable": "output_image", "unit": "token", "cost_usd": 0.00003},
                        {"billable": "output_image", "unit": "image", "cost_usd": None},
                        {"billable": "output_image", "unit": "image", "cost_usd": "bad"},
                        "not-a-dict",
                    ],
                }
            ]
        },
    }

    def handler(request: httpx.Request) -> httpx.Response:
        for suffix, payload in payloads.items():
            if request.url.path.endswith(suffix):
                return httpx.Response(200, json=payload)
        return httpx.Response(404)

    provider = OpenRouterProvider(Settings(), transport=httpx.MockTransport(handler))

    meta = asyncio.run(provider.list_model_endpoints("meta/muse-image-2"))[0]
    assert meta.parameter_values == {
        "resolution": ("1K", "2K"),
        "aspect_ratio": ("1:1", "4:3", "16:9"),
    }
    assert "n" in meta.supported_parameters
    assert "size" in meta.supported_parameters
    assert "quality" not in meta.supported_parameters
    assert meta.pricing_rows == (
        PricingRow(billable="output_image", unit="image", cost_usd=0.01, variant=None),
    )

    flux = asyncio.run(provider.list_model_endpoints("black-forest-labs/flux-3-1-image"))[0]
    assert flux.parameter_values == {
        "resolution": ("1K", "2K", "4K"),
        "aspect_ratio": ("1:1", "4:3"),
        "quality": ("low", "high"),
    }
    assert flux.pricing_rows == (
        PricingRow(billable="output_image", unit="image", cost_usd=0.015, variant="low_1k"),
        PricingRow(billable="output_image", unit="image", cost_usd=0.04, variant="low_2k"),
        PricingRow(billable="output_image", unit="image", cost_usd=0.28, variant="high_4k"),
    )

    sunburst = asyncio.run(provider.list_model_endpoints("openai/gpt-image-2.6-sunburst"))[0]
    assert sunburst.parameter_values == {
        "aspect_ratio": ("1:1", "3:2", "4:3"),
        "quality": ("auto", "low", "medium", "high"),
    }
    assert "resolution" not in sunburst.supported_parameters
    assert sunburst.is_token_billed is True
    assert sunburst.pricing_rows == (
        PricingRow(billable="input_text", unit="token", cost_usd=0.000005, variant=None),
        PricingRow(billable="output_image", unit="token", cost_usd=0.00003, variant=None),
    )
