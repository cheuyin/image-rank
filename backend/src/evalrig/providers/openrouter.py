"""OpenRouter adapter for the dedicated Images API.

Quirks handled here (and nowhere else):
- Discovery via GET /images/models (+ per-endpoint records); capabilities are
  per-endpoint, so only send parameters an endpoint actually supports.
- Generation via POST /images with b64_json so bytes are owned immediately
  (signed URLs expire after 24h); URL responses are downloaded as a fallback.
- Provenance headers (X-Generation-Id, X-Provider-Name) and usage.cost are
  captured onto GenerationResult for reproducibility.
"""

import base64
import binascii
import time

import httpx

from evalrig.core.config import Settings
from evalrig.providers.base import (
    EndpointInfo,
    GeneratedImage,
    GenerationRequest,
    GenerationResult,
    ImageModelInfo,
    PricingRow,
    ProviderError,
)


class OpenRouterProvider:
    def __init__(
        self, settings: Settings, *, transport: httpx.AsyncBaseTransport | None = None
    ) -> None:
        self._base_url = settings.openrouter_base_url.rstrip("/")
        self._api_key = (
            settings.openrouter_api_key.get_secret_value() if settings.openrouter_api_key else None
        )
        self._timeout = settings.request_timeout_seconds
        self._transport = transport

    @property
    def name(self) -> str:
        return "openrouter"

    def _client(self) -> httpx.AsyncClient:
        headers = {"Content-Type": "application/json"}
        if self._api_key:
            headers["Authorization"] = f"Bearer {self._api_key}"
        return httpx.AsyncClient(
            base_url=self._base_url,
            headers=headers,
            timeout=self._timeout,
            transport=self._transport,
        )

    async def list_image_models(self) -> list[ImageModelInfo]:
        async with self._client() as client:
            response = await client.get("/images/models")
        payload = _json_or_raise(response)
        models: list[ImageModelInfo] = []
        for entry in payload.get("data", []):
            modalities = (entry.get("architecture") or {}).get("input_modalities") or []
            res_spec = (entry.get("supported_parameters") or {}).get("resolution") or {}
            res_values = res_spec.get("values") if isinstance(res_spec, dict) else None
            models.append(
                ImageModelInfo(
                    id=entry["id"],
                    name=entry.get("name", entry["id"]),
                    input_modalities=tuple(modalities),
                    supported_resolutions=tuple(str(v) for v in (res_values or ())),
                )
            )
        return models

    async def list_model_endpoints(self, model_id: str) -> list[EndpointInfo]:
        async with self._client() as client:
            response = await client.get(f"/images/models/{model_id}/endpoints")
        payload = _json_or_raise(response)
        endpoints: list[EndpointInfo] = []
        for entry in payload.get("endpoints", []):
            pricing_rows: list[PricingRow] = []
            for line in entry.get("pricing") or []:
                if not isinstance(line, dict):
                    continue
                raw_cost = line.get("cost_usd")
                if raw_cost is None or isinstance(raw_cost, bool):
                    continue
                try:
                    parsed_cost = float(raw_cost)
                except (TypeError, ValueError):
                    continue
                pricing_rows.append(
                    PricingRow(
                        billable=str(line.get("billable") or ""),
                        unit=str(line["unit"]) if line.get("unit") is not None else None,
                        cost_usd=parsed_cost,
                        variant=str(line["variant"]) if line.get("variant") is not None else None,
                    )
                )

            output_rows = [row for row in pricing_rows if row.billable == "output_image"]
            image_rows = [row for row in output_rows if row.unit in (None, "image")]
            token_rows = [row for row in output_rows if row.unit == "token"]
            variant_2k = [
                row.cost_usd for row in image_rows if "2k" in (row.variant or "").lower()
            ]
            base_image = [row.cost_usd for row in image_rows if not row.variant]
            cost = image_rows[0].cost_usd if image_rows else None
            if variant_2k:
                price_2k: float | None = min(variant_2k)
            elif base_image:
                price_2k = min(base_image)
            else:
                price_2k = None
            is_token_billed = price_2k is None and len(token_rows) > 0

            raw_params = entry.get("supported_parameters") or {}
            parameter_values: dict[str, tuple[str, ...]] = {}
            for key, spec in raw_params.items():
                if isinstance(spec, dict) and isinstance(spec.get("values"), list):
                    values = tuple(str(v) for v in spec["values"])
                    if values:
                        parameter_values[key] = values

            endpoints.append(
                EndpointInfo(
                    provider_slug=entry.get("provider_slug") or entry.get("provider_tag") or "",
                    provider_name=entry.get("provider_name"),
                    supported_parameters=frozenset(raw_params.keys()),
                    cost_usd=cost,
                    price_2k_usd=price_2k,
                    is_token_billed=is_token_billed,
                    parameter_values=parameter_values,
                    pricing_rows=tuple(pricing_rows),
                )
            )
        return endpoints

    async def generate(self, request: GenerationRequest) -> GenerationResult:
        body: dict[str, object] = {
            "model": request.model,
            "prompt": request.prompt,
            "n": request.n,
            "response_format": "b64_json",
        }
        if request.provider_only:
            body["provider"] = {
                "only": list(request.provider_only),
                "allow_fallbacks": request.allow_fallbacks,
            }
        if request.aspect_ratio is not None:
            body["aspect_ratio"] = request.aspect_ratio
        if request.resolution is not None:
            body["resolution"] = request.resolution
        if request.quality is not None:
            body["quality"] = request.quality

        started = time.perf_counter()
        async with self._client() as client:
            response = await client.post("/images", json=body)
            payload = _json_or_raise(response)
            images = []
            for item in payload.get("data") or []:
                data = await _image_bytes(client, item)
                width, height = _dimensions(data)
                images.append(
                    GeneratedImage(
                        data=data, media_type=item.get("media_type"), width=width, height=height
                    )
                )
        latency_ms = (time.perf_counter() - started) * 1000

        if not images:
            raise ProviderError("OpenRouter returned no images")
        usage = payload.get("usage") or {}
        return GenerationResult(
            images=tuple(images),
            model=request.model,
            provider_name=response.headers.get("X-Provider-Name"),
            generation_id=response.headers.get("X-Generation-Id"),
            cost_usd=usage.get("cost"),
            latency_ms=latency_ms,
        )


async def _image_bytes(client: httpx.AsyncClient, item: dict) -> bytes:
    if item.get("b64_json"):
        try:
            return base64.b64decode(item["b64_json"])
        except (binascii.Error, ValueError) as exc:
            raise ProviderError(f"invalid b64_json from provider: {exc}") from exc
    if item.get("url"):
        # Signed URL fallback: download now, bytes are the stored asset.
        response = await client.get(item["url"])
        if response.status_code >= 400:
            raise ProviderError(
                "failed to download generated image", status_code=response.status_code
            )
        return response.content
    raise ProviderError("provider image entry has neither b64_json nor url")


def _json_or_raise(response: httpx.Response) -> dict:
    if response.status_code >= 400:
        raise ProviderError(
            f"OpenRouter HTTP {response.status_code}: {response.text[:500]}",
            status_code=response.status_code,
        )
    try:
        return response.json()
    except ValueError as exc:
        raise ProviderError(f"invalid JSON from OpenRouter: {exc}") from exc


def _dimensions(data: bytes) -> tuple[int | None, int | None]:
    """Best-effort (width, height) for PNG/JPEG/WebP; None when unknown."""
    if data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) >= 24:
        return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    if data[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(data):
            if data[i] != 0xFF:
                return None, None
            marker = data[i + 1]
            length = int.from_bytes(data[i + 2 : i + 4], "big")
            if marker in (0xC0, 0xC1, 0xC2):  # SOF0/1/2: height then width
                return int.from_bytes(data[i + 7 : i + 9], "big"), int.from_bytes(
                    data[i + 5 : i + 7], "big"
                )
            i += 2 + length
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        chunk = data[12:16]
        if chunk == b"VP8X" and len(data) >= 30:
            width = 1 + int.from_bytes(data[24:27], "little")
            height = 1 + int.from_bytes(data[27:30], "little")
            return width, height
        if chunk == b"VP8L" and len(data) >= 25 and data[20] == 0x2F:
            bits = int.from_bytes(data[21:25], "little")
            return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
        if chunk == b"VP8 " and len(data) >= 30 and data[23:26] == b"\x9d\x01\x2a":
            width = int.from_bytes(data[26:28], "little") & 0x3FFF
            height = int.from_bytes(data[28:30], "little") & 0x3FFF
            return width, height
    return None, None
