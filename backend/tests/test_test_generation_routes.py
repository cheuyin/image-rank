"""HTTP route tests for direct test generation endpoints."""

import time
from pathlib import Path

from fastapi.testclient import TestClient

from evalrig.api.app import create_app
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
from tests.conftest import TINY_PNG


class RouteFakeProvider:
    def __init__(self) -> None:
        self._counter = 0

    @property
    def name(self) -> str:
        return "route-fake"

    async def list_image_models(self) -> list[ImageModelInfo]:
        return []

    async def list_model_endpoints(self, model_id: str) -> list[EndpointInfo]:
        if model_id == "black-forest-labs/flux-3-1-image":
            return [
                EndpointInfo(
                    provider_slug="black-forest-labs",
                    provider_name="Black Forest Labs",
                    supported_parameters=frozenset({"aspect_ratio", "resolution", "quality"}),
                    parameter_values={
                        "aspect_ratio": ("1:1", "4:3"),
                        "resolution": ("1K", "2K"),
                        "quality": ("low", "high"),
                    },
                    pricing_rows=(
                        PricingRow("output_image", "image", 0.015, "low_1k"),
                        PricingRow("output_image", "image", 0.04, "low_2k"),
                    ),
                )
            ]
        if model_id == "m/fail":
            return [
                EndpointInfo(
                    provider_slug="fail-co",
                    provider_name="FailCo",
                    supported_parameters=frozenset(),
                    pricing_rows=(PricingRow("output_image", "image", 0.02),),
                )
            ]
        return []

    async def generate(self, request: GenerationRequest) -> GenerationResult:
        if request.model == "m/fail":
            raise ProviderError("HTTP 402: insufficient credits", status_code=402)
        self._counter += 1
        data = TINY_PNG + f"-route-{self._counter}".encode()
        return GenerationResult(
            images=(GeneratedImage(data=data, media_type="image/png", width=1, height=1),),
            model=request.model,
            provider_name="Black Forest Labs",
            generation_id=f"gen-r-{self._counter}",
            cost_usd=0.04,
            latency_ms=15.0,
        )


def _client(tmp_path: Path) -> TestClient:
    settings = Settings(
        database_url=f"sqlite:///{tmp_path}/test_gen_routes.db",
        data_dir=str(tmp_path / "data"),
        prompts_seed_path=str(tmp_path / "none.jsonl"),
    )
    return TestClient(create_app(settings, image_provider=RouteFakeProvider()))


def test_options_and_estimate_routes(tmp_path: Path) -> None:
    client = _client(tmp_path)

    bad = client.get("/api/models/options", params={"model": "invalid-slug"})
    assert bad.status_code == 422

    opts = client.get(
        "/api/models/options",
        params={"model": "black-forest-labs/flux-3-1-image"},
    )
    assert opts.status_code == 200
    body = opts.json()
    assert body["supports_quality"] is True
    assert body["qualities"] == ["low", "high"]
    assert body["supports_resolution"] is True
    assert body["resolutions"] == ["1K", "2K"]
    assert body["aspect_ratios"] == ["1:1", "4:3"]

    est = client.get(
        "/api/models/estimate",
        params={
            "model": "black-forest-labs/flux-3-1-image",
            "quality": "low",
            "resolution": "2K",
        },
    )
    assert est.status_code == 200
    assert est.json()["estimate_kind"] == "exact"
    assert est.json()["estimated_cost_usd"] == 0.04


def test_lifecycle_download_and_delete(tmp_path: Path) -> None:
    client = _client(tmp_path)

    bad = client.post(
        "/api/test-generations",
        json={
            "model_slug": "black-forest-labs/flux-3-1-image",
            "prompt_text": "bad aspect",
            "aspect_ratio": "9:16",
        },
    )
    assert bad.status_code == 422

    created = client.post(
        "/api/test-generations",
        json={
            "model_slug": "black-forest-labs/flux-3-1-image",
            "prompt_text": "glass teapot in soft light",
            "aspect_ratio": "4:3",
            "resolution": "2K",
            "quality": "low",
        },
    )
    assert created.status_code == 202
    gen_id = created.json()["id"]

    record = {}
    for _ in range(50):
        record = client.get(f"/api/test-generations/{gen_id}").json()
        if record["status"] in ("completed", "failed"):
            break
        time.sleep(0.05)
    assert record["status"] == "completed"
    assert record["cost_usd"] == 0.04
    assert record["image_url"] is not None
    assert record["download_url"] is not None

    inline = client.get(record["image_url"])
    assert inline.status_code == 200
    assert inline.content.startswith(b"\x89PNG")

    dl = client.get(record["download_url"])
    assert dl.status_code == 200
    assert "attachment" in dl.headers.get("content-disposition", "")
    assert "black-forest-labs-flux-3-1-image" in dl.headers.get("content-disposition", "")

    assert client.get("/api/test-images/../../etc/passwd").status_code in (404, 405)

    history = client.get("/api/test-generations").json()
    assert [item["id"] for item in history] == [gen_id]

    assert client.delete(f"/api/test-generations/{gen_id}").status_code == 204
    assert client.get(f"/api/test-generations/{gen_id}").status_code == 404
    assert client.delete(f"/api/test-generations/{gen_id}").status_code == 404


def test_failed_generation_and_active_delete_conflict(tmp_path: Path) -> None:
    client = _client(tmp_path)

    resp = client.post(
        "/api/test-generations",
        json={"model_slug": "m/fail", "prompt_text": "test error"},
    )
    assert resp.status_code == 202
    gen_id = resp.json()["id"]

    record = {}
    for _ in range(50):
        record = client.get(f"/api/test-generations/{gen_id}").json()
        if record["status"] in ("completed", "failed"):
            break
        time.sleep(0.05)
    assert record["status"] == "failed"
    assert "402" in record["error"]

    # Insert an active row directly to verify 409 response while in flight.
    app_state = client.app.state  # type: ignore[attr-defined]
    from evalrig.storage.models import RunStatus, TestGenerationRow

    with app_state.session_factory() as session:
        session.add(
            TestGenerationRow(
                id="active-row",
                model_slug="m/fail",
                prompt_text="in flight",
                status=RunStatus.RUNNING,
            )
        )
        session.commit()
    assert client.delete("/api/test-generations/active-row").status_code == 409
