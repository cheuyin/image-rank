"""Service tests for TestGenerationService: isolation, retention, recovery, delete."""

import asyncio
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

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
from evalrig.services.stats_service import StatsService
from evalrig.services.test_generation_service import (
    TestGenerationConflictError,
    TestGenerationInput,
    TestGenerationService,
    TestGenerationValidationError,
)
from evalrig.storage.database import make_session_factory
from evalrig.storage.models import EvalPairRow, GenerationRow, RunStatus, TestGenerationRow
from tests.conftest import TINY_PNG


class StubTestProvider:
    def __init__(self, *, identical_bytes: bool = False) -> None:
        self.requests: list[GenerationRequest] = []
        self.endpoint_calls = 0
        self.identical_bytes = identical_bytes
        self._counter = 0

    @property
    def name(self) -> str:
        return "stub"

    async def list_image_models(self) -> list[ImageModelInfo]:
        return []

    async def list_model_endpoints(self, model_id: str) -> list[EndpointInfo]:
        self.endpoint_calls += 1
        if model_id == "bfl/flux":
            return [
                EndpointInfo(
                    provider_slug="bfl",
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
                    provider_slug="pin-fail",
                    provider_name="FailCo",
                    supported_parameters=frozenset({"aspect_ratio"}),
                    parameter_values={"aspect_ratio": ("1:1",)},
                    pricing_rows=(PricingRow("output_image", "image", 0.02),),
                )
            ]
        return []

    async def generate(self, request: GenerationRequest) -> GenerationResult:
        self.requests.append(request)
        if request.model == "m/fail":
            raise ProviderError("content moderation blocked", status_code=400)
        self._counter += 1
        payload = TINY_PNG if self.identical_bytes else TINY_PNG + f"-{self._counter}".encode()
        return GenerationResult(
            images=(GeneratedImage(data=payload, media_type="image/png", width=1, height=1),),
            model=request.model,
            provider_name="Black Forest Labs",
            generation_id=f"gen-test-{self._counter}",
            cost_usd=0.04,
            latency_ms=25.0,
        )


def _setup(tmp_path: Path, provider: StubTestProvider, now_ref: list[datetime]):
    settings = Settings(
        database_url=f"sqlite:///{tmp_path}/test_gen.db",
        data_dir=str(tmp_path / "data"),
        prompts_seed_path=str(tmp_path / "none.jsonl"),
    )
    factory = make_session_factory(settings)
    service = TestGenerationService(
        factory,
        provider,
        Path(settings.data_dir) / "test_images",
        retention_days=7,
        now_fn=lambda: now_ref[0],
    )
    return settings, factory, service


def test_enqueue_execute_lifecycle_pins_provider_and_isolates_eval(tmp_path: Path) -> None:
    now_ref = [datetime(2026, 12, 31, 12, 0, tzinfo=UTC)]
    provider = StubTestProvider()
    settings, factory, service = _setup(tmp_path, provider, now_ref)

    queued = asyncio.run(
        service.enqueue(
            TestGenerationInput(
                model_slug="bfl/flux",
                prompt_text="ceramic mug on oak table",
                aspect_ratio="4:3",
                resolution="2K",
                quality="low",
            )
        )
    )
    assert queued.status == "queued"
    assert queued.estimated_cost_usd == 0.04
    assert queued.image_filename is None

    asyncio.run(service.execute(queued.id))
    done = service.get(queued.id)
    assert done is not None
    assert done.status == "completed"
    assert done.cost_usd == 0.04
    assert done.width == 1
    assert done.height == 1
    assert done.provider_generation_id == "gen-test-1"
    assert done.image_filename is not None
    assert (service.image_dir / done.image_filename).is_file()
    assert not (Path(settings.data_dir) / "images" / done.image_filename).exists()

    req = provider.requests[0]
    assert req.provider_only == ("bfl",)
    assert req.allow_fallbacks is False
    assert req.quality == "low"
    assert req.resolution == "2K"
    assert req.aspect_ratio == "4:3"

    with factory() as session:
        assert session.query(GenerationRow).count() == 0
        assert session.query(EvalPairRow).count() == 0
    assert StatsService(factory).leaderboard().entries == ()


def test_duplicate_sha256_allowed_and_ref_safe_delete(tmp_path: Path) -> None:
    now_ref = [datetime(2026, 12, 31, 12, 0, tzinfo=UTC)]
    provider = StubTestProvider(identical_bytes=True)
    _settings, _factory, service = _setup(tmp_path, provider, now_ref)

    first = asyncio.run(
        service.enqueue(TestGenerationInput(model_slug="bfl/flux", prompt_text="same image 1"))
    )
    second = asyncio.run(
        service.enqueue(TestGenerationInput(model_slug="bfl/flux", prompt_text="same image 2"))
    )
    asyncio.run(service.execute(first.id))
    asyncio.run(service.execute(second.id))

    r1 = service.get(first.id)
    r2 = service.get(second.id)
    assert r1 is not None and r2 is not None
    assert r1.image_filename == r2.image_filename
    assert r1.image_filename is not None
    shared_path = service.image_dir / r1.image_filename
    assert shared_path.is_file()

    service.delete(first.id)
    assert shared_path.is_file()

    service.delete(second.id)
    assert not shared_path.exists()


def test_validation_rejects_unsupported_param_and_invalid_enum(tmp_path: Path) -> None:
    now_ref = [datetime(2026, 12, 31, 12, 0, tzinfo=UTC)]
    provider = StubTestProvider()
    _settings, _factory, service = _setup(tmp_path, provider, now_ref)

    with pytest.raises(TestGenerationValidationError, match="does not support parameter"):
        asyncio.run(
            service.enqueue(
                TestGenerationInput(model_slug="m/fail", prompt_text="hi", quality="high")
            )
        )

    with pytest.raises(TestGenerationValidationError, match="unsupported aspect_ratio"):
        asyncio.run(
            service.enqueue(
                TestGenerationInput(model_slug="bfl/flux", prompt_text="hi", aspect_ratio="21:9")
            )
        )


def test_failure_persistence_and_startup_recovery(tmp_path: Path) -> None:
    now_ref = [datetime(2026, 12, 31, 12, 0, tzinfo=UTC)]
    provider = StubTestProvider()
    _settings, factory, service = _setup(tmp_path, provider, now_ref)

    job = asyncio.run(
        service.enqueue(TestGenerationInput(model_slug="m/fail", prompt_text="blocked"))
    )
    with pytest.raises(TestGenerationConflictError):
        service.delete(job.id)

    asyncio.run(service.execute(job.id))
    failed = service.get(job.id)
    assert failed is not None
    assert failed.status == "failed"
    assert failed.error is not None and "moderation" in failed.error

    with factory() as session:
        session.add(
            TestGenerationRow(
                id="stale-q",
                model_slug="bfl/flux",
                prompt_text="queued",
                status=RunStatus.QUEUED,
                created_at=now_ref[0],
            )
        )
        session.add(
            TestGenerationRow(
                id="stale-r",
                model_slug="bfl/flux",
                prompt_text="running",
                status=RunStatus.RUNNING,
                created_at=now_ref[0],
            )
        )
        session.commit()

    failed_count, _purged = service.startup_maintenance()
    assert failed_count == 2
    assert service.get("stale-q").status == "failed"  # type: ignore[union-attr]
    assert service.get("stale-r").status == "failed"  # type: ignore[union-attr]


def test_seven_day_purge_keeps_shared_files_and_ignores_eval_images(tmp_path: Path) -> None:
    day0 = datetime(2026, 12, 20, 12, 0, tzinfo=UTC)
    now_ref = [day0]
    provider = StubTestProvider(identical_bytes=True)
    settings, _factory, service = _setup(tmp_path, provider, now_ref)

    eval_img_dir = Path(settings.data_dir) / "images"
    eval_img_dir.mkdir(parents=True, exist_ok=True)
    eval_sentinel = eval_img_dir / "eval.png"
    eval_sentinel.write_bytes(TINY_PNG)

    old_job = asyncio.run(
        service.enqueue(TestGenerationInput(model_slug="bfl/flux", prompt_text="old"))
    )
    asyncio.run(service.execute(old_job.id))
    old_done = service.get(old_job.id)
    assert old_done is not None and old_done.image_filename is not None
    shared_file = service.image_dir / old_done.image_filename

    now_ref[0] = day0 + timedelta(days=3)
    new_job = asyncio.run(
        service.enqueue(TestGenerationInput(model_slug="bfl/flux", prompt_text="new"))
    )
    asyncio.run(service.execute(new_job.id))

    now_ref[0] = day0 + timedelta(days=8)
    recent = service.list_recent()
    assert [r.id for r in recent] == [new_job.id]
    assert shared_file.is_file()
    assert eval_sentinel.is_file()

    now_ref[0] = day0 + timedelta(days=11)
    assert service.list_recent() == []
    assert not shared_file.exists()
    assert eval_sentinel.is_file()
