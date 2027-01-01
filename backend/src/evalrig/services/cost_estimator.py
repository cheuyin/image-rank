"""Pure cost estimation helper for pre-generation estimates."""

import re
from dataclasses import dataclass

from evalrig.providers.base import EndpointInfo

_VARIANT_SPLIT_RE = re.compile(r"[_\-\s/]+")


@dataclass(frozen=True)
class HistoricalCostStats:
    avg_cost_usd: float
    min_cost_usd: float
    max_cost_usd: float
    sample_count: int
    matched_quality: bool = False


@dataclass(frozen=True)
class CostEstimate:
    model_slug: str
    estimate_kind: str  # "exact" | "range" | "historical" | "token_rate" | "unknown"
    estimated_cost_usd: float | None
    min_cost_usd: float | None
    max_cost_usd: float | None
    token_rate_usd: float | None
    sample_count: int
    note: str


def _variant_tokens(variant: str | None) -> set[str]:
    if not variant:
        return set()
    return {tok for tok in _VARIANT_SPLIT_RE.split(variant.strip().lower()) if tok}


def estimate_endpoint_cost(
    model_slug: str,
    endpoint: EndpointInfo | None,
    *,
    quality: str | None = None,
    resolution: str | None = None,
    aspect_ratio: str | None = None,
    history: HistoricalCostStats | None = None,
) -> CostEstimate:
    """Estimate single-image cost from endpoint pricing and optional local history."""
    del aspect_ratio  # Reserved for future aspect-specific schedules.
    if endpoint is None:
        return CostEstimate(
            model_slug=model_slug,
            estimate_kind="unknown",
            estimated_cost_usd=None,
            min_cost_usd=None,
            max_cost_usd=None,
            token_rate_usd=None,
            sample_count=0,
            note="Pricing unavailable from provider",
        )

    output_rows = [row for row in endpoint.pricing_rows if row.billable == "output_image"]
    image_rows = [row for row in output_rows if row.unit in (None, "image")]
    token_rows = [row for row in output_rows if row.unit == "token"]

    if image_rows:
        variant_rows = [row for row in image_rows if row.variant]
        flat_rows = [row for row in image_rows if not row.variant]

        if variant_rows:
            q = quality.strip().lower() if quality else None
            r = resolution.strip().lower() if resolution else None
            q_used = bool(q and any(q in _variant_tokens(row.variant) for row in variant_rows))
            r_used = bool(r and any(r in _variant_tokens(row.variant) for row in variant_rows))

            if q_used or r_used:
                candidates = [
                    row
                    for row in variant_rows
                    if (not q_used or q in _variant_tokens(row.variant))
                    and (not r_used or r in _variant_tokens(row.variant))
                ]
                if candidates:
                    costs = {row.cost_usd for row in candidates}
                    if len(costs) == 1:
                        return CostEstimate(
                            model_slug=model_slug,
                            estimate_kind="exact",
                            estimated_cost_usd=candidates[0].cost_usd,
                            min_cost_usd=None,
                            max_cost_usd=None,
                            token_rate_usd=None,
                            sample_count=0,
                            note=f"Catalog variant: {candidates[0].variant}",
                        )
                    return CostEstimate(
                        model_slug=model_slug,
                        estimate_kind="range",
                        estimated_cost_usd=None,
                        min_cost_usd=min(costs),
                        max_cost_usd=max(costs),
                        token_rate_usd=None,
                        sample_count=0,
                        note="Catalog tier range",
                    )

            if not flat_rows:
                costs = [row.cost_usd for row in variant_rows]
                lo, hi = min(costs), max(costs)
                if lo == hi:
                    return CostEstimate(
                        model_slug=model_slug,
                        estimate_kind="exact",
                        estimated_cost_usd=lo,
                        min_cost_usd=None,
                        max_cost_usd=None,
                        token_rate_usd=None,
                        sample_count=0,
                        note=f"Catalog variant: {variant_rows[0].variant}",
                    )
                return CostEstimate(
                    model_slug=model_slug,
                    estimate_kind="range",
                    estimated_cost_usd=None,
                    min_cost_usd=lo,
                    max_cost_usd=hi,
                    token_rate_usd=None,
                    sample_count=0,
                    note="Catalog tier range",
                )

        if flat_rows:
            costs = [row.cost_usd for row in flat_rows]
            lo, hi = min(costs), max(costs)
            if lo == hi:
                return CostEstimate(
                    model_slug=model_slug,
                    estimate_kind="exact",
                    estimated_cost_usd=lo,
                    min_cost_usd=None,
                    max_cost_usd=None,
                    token_rate_usd=None,
                    sample_count=0,
                    note="Flat per-image catalog price",
                )
            return CostEstimate(
                model_slug=model_slug,
                estimate_kind="range",
                estimated_cost_usd=None,
                min_cost_usd=lo,
                max_cost_usd=hi,
                token_rate_usd=None,
                sample_count=0,
                note="Catalog price range",
            )

    if token_rows:
        token_rate = token_rows[0].cost_usd
        if history is not None and history.sample_count >= 1:
            scope = "at this quality" if history.matched_quality else "for this model"
            return CostEstimate(
                model_slug=model_slug,
                estimate_kind="historical",
                estimated_cost_usd=round(history.avg_cost_usd, 6),
                min_cost_usd=round(history.min_cost_usd, 6),
                max_cost_usd=round(history.max_cost_usd, 6),
                token_rate_usd=token_rate,
                sample_count=history.sample_count,
                note=f"Token-billed; avg of {history.sample_count} local call(s) {scope}",
            )
        return CostEstimate(
            model_slug=model_slug,
            estimate_kind="token_rate",
            estimated_cost_usd=None,
            min_cost_usd=None,
            max_cost_usd=None,
            token_rate_usd=token_rate,
            sample_count=0,
            note="Token-billed; actual cost varies by output tokens",
        )

    if endpoint.cost_usd is not None:
        return CostEstimate(
            model_slug=model_slug,
            estimate_kind="exact",
            estimated_cost_usd=endpoint.cost_usd,
            min_cost_usd=None,
            max_cost_usd=None,
            token_rate_usd=None,
            sample_count=0,
            note="Endpoint headline price",
        )

    return CostEstimate(
        model_slug=model_slug,
        estimate_kind="unknown",
        estimated_cost_usd=None,
        min_cost_usd=None,
        max_cost_usd=None,
        token_rate_usd=None,
        sample_count=0,
        note="Pricing unavailable from provider",
    )
