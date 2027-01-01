"""Unit tests for the pure cost estimator covering all five estimate modes."""

from evalrig.providers.base import EndpointInfo, PricingRow
from evalrig.services.cost_estimator import HistoricalCostStats, estimate_endpoint_cost


def test_exact_variant_match_quality_and_resolution() -> None:
    endpoint = EndpointInfo(
        provider_slug="black-forest-labs",
        provider_name="Black Forest Labs",
        supported_parameters=frozenset({"quality", "resolution", "aspect_ratio"}),
        pricing_rows=(
            PricingRow("output_image", "image", 0.015, "low_1k"),
            PricingRow("output_image", "image", 0.04, "low_2k"),
            PricingRow("output_image", "image", 0.06, "high_2k"),
            PricingRow("output_image", "image", 0.28, "high_4k"),
        ),
    )
    estimate = estimate_endpoint_cost(
        "black-forest-labs/flux-3-1-image",
        endpoint,
        quality="low",
        resolution="2K",
    )
    assert estimate.estimate_kind == "exact"
    assert estimate.estimated_cost_usd == 0.04
    assert estimate.note == "Catalog variant: low_2k"


def test_partial_variant_match_returns_range() -> None:
    endpoint = EndpointInfo(
        provider_slug="black-forest-labs",
        provider_name="Black Forest Labs",
        supported_parameters=frozenset({"quality", "resolution"}),
        pricing_rows=(
            PricingRow("output_image", "image", 0.04, "low_2k"),
            PricingRow("output_image", "image", 0.06, "high_2k"),
            PricingRow("output_image", "image", 0.28, "high_4k"),
        ),
    )
    estimate = estimate_endpoint_cost(
        "black-forest-labs/flux-3-1-image",
        endpoint,
        resolution="2K",
    )
    assert estimate.estimate_kind == "range"
    assert estimate.estimated_cost_usd is None
    assert estimate.min_cost_usd == 0.04
    assert estimate.max_cost_usd == 0.06


def test_flat_per_image_price_is_exact() -> None:
    endpoint = EndpointInfo(
        provider_slug="meta",
        provider_name="Meta",
        supported_parameters=frozenset({"resolution", "aspect_ratio"}),
        pricing_rows=(PricingRow("output_image", "image", 0.01, None),),
    )
    estimate = estimate_endpoint_cost("meta/muse-image-2", endpoint, resolution="2K")
    assert estimate.estimate_kind == "exact"
    assert estimate.estimated_cost_usd == 0.01
    assert estimate.note == "Flat per-image catalog price"


def test_token_billed_uses_historical_stats_when_available() -> None:
    endpoint = EndpointInfo(
        provider_slug="openai",
        provider_name="OpenAI",
        supported_parameters=frozenset({"quality", "aspect_ratio"}),
        is_token_billed=True,
        pricing_rows=(
            PricingRow("input_text", "token", 0.000005),
            PricingRow("output_image", "token", 0.00003),
        ),
    )
    history = HistoricalCostStats(
        avg_cost_usd=0.0736,
        min_cost_usd=0.0491,
        max_cost_usd=0.1957,
        sample_count=24,
        matched_quality=True,
    )
    estimate = estimate_endpoint_cost(
        "openai/gpt-image-2.6-sunburst",
        endpoint,
        quality="auto",
        history=history,
    )
    assert estimate.estimate_kind == "historical"
    assert estimate.estimated_cost_usd == 0.0736
    assert estimate.min_cost_usd == 0.0491
    assert estimate.max_cost_usd == 0.1957
    assert estimate.token_rate_usd == 0.00003
    assert estimate.sample_count == 24
    assert "at this quality" in estimate.note


def test_token_billed_without_history_returns_token_rate() -> None:
    endpoint = EndpointInfo(
        provider_slug="openai",
        provider_name="OpenAI",
        supported_parameters=frozenset({"quality"}),
        is_token_billed=True,
        pricing_rows=(PricingRow("output_image", "token", 0.00003),),
    )
    estimate = estimate_endpoint_cost("openai/gpt-image-2.6-sunburst", endpoint)
    assert estimate.estimate_kind == "token_rate"
    assert estimate.estimated_cost_usd is None
    assert estimate.token_rate_usd == 0.00003
    assert estimate.sample_count == 0


def test_endpoint_headline_cost_fallback() -> None:
    endpoint = EndpointInfo(
        provider_slug="vendor",
        provider_name="Vendor",
        supported_parameters=frozenset(),
        cost_usd=0.025,
    )
    estimate = estimate_endpoint_cost("vendor/model", endpoint)
    assert estimate.estimate_kind == "exact"
    assert estimate.estimated_cost_usd == 0.025
    assert estimate.note == "Endpoint headline price"


def test_missing_endpoint_or_pricing_returns_unknown_never_zero() -> None:
    no_endpoint = estimate_endpoint_cost("vendor/missing", None)
    assert no_endpoint.estimate_kind == "unknown"
    assert no_endpoint.estimated_cost_usd is None

    empty_endpoint = EndpointInfo(
        provider_slug="vendor",
        provider_name="Vendor",
        supported_parameters=frozenset(),
    )
    no_price = estimate_endpoint_cost("vendor/unpriced", empty_endpoint)
    assert no_price.estimate_kind == "unknown"
    assert no_price.estimated_cost_usd is None
