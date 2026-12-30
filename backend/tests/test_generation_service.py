"""GenerationService against a fake provider on a temp DB/image dir."""

import asyncio
from pathlib import Path

from evalrig.core.config import Settings
from evalrig.services.generation_service import GenerationService, RunInput
from evalrig.storage.database import make_session_factory
from tests.conftest import FakeImageProvider


def _service(
    tmp_path: Path, provider: FakeImageProvider, budget: float | None = None
) -> GenerationService:
    settings = Settings(database_url=f"sqlite:///{tmp_path}/svc.db")
    return GenerationService(make_session_factory(settings), provider, tmp_path / "images", budget)


def _input(**overrides) -> RunInput:
    base = dict(
        prompt_text="a red panda",
        prompt_id=None,
        aspect_ratio="1:1",
        resolution="1K",
        count=2,
        model_slugs=["m/a", "m/b"],
    )
    base.update(overrides)
    return RunInput(**base)


def test_execute_multi_model_and_snapshots(tmp_path: Path, fake_provider) -> None:
    service = _service(tmp_path, fake_provider)
    record = service.create_run(_input())
    assert record.status == "queued"

    asyncio.run(service.execute_run(record.id))

    done = service.get_run(record.id)
    assert done.status == "completed"
    assert abs(done.total_cost_usd - (0.05 * 2 + 0.04 * 2)) < 1e-9

    generations = service.list_generations(run_id=record.id)
    assert len(generations) == 4
    by_slug = {}
    for gen in generations:
        by_slug.setdefault(gen.model_slug, []).append(gen)
        assert (service.image_dir / gen.image_filename).is_file()
        assert gen.provider_name == "FakeProvider"
        assert gen.prompt_text == "a red panda"
        assert gen.aspect_ratio == "1:1"
        assert gen.resolution == "1K"

    pinned = [r.provider_only for r in fake_provider.requests]
    assert pinned == [("pin-a",), ("pin-a",), ("pin-b",), ("pin-b",)]


def test_all_failures_mark_run_failed(tmp_path: Path, fake_provider) -> None:
    service = _service(tmp_path, fake_provider)
    record = service.create_run(_input(model_slugs=["m/fail"], count=1))
    asyncio.run(service.execute_run(record.id))
    done = service.get_run(record.id)
    assert done.status == "failed"
    assert "provider boom" in done.error
    assert service.list_generations(run_id=record.id) == []


def test_budget_cap_stops_run(tmp_path: Path, fake_provider) -> None:
    service = _service(tmp_path, fake_provider, budget=0.06)
    record = service.create_run(_input(model_slugs=["m/a"], count=4))
    asyncio.run(service.execute_run(record.id))
    done = service.get_run(record.id)
    assert done.status == "completed"  # partial success still completes
    assert "budget cap" in done.error
    assert len(service.list_generations(run_id=record.id)) == 2  # 0.05 + 0.05, then cap check stops
    assert abs(done.total_cost_usd - 0.10) < 1e-9


def test_per_model_quality_sent_only_when_supported(
    tmp_path: Path, fake_provider, monkeypatch
) -> None:
    import sys

    from evalrig.providers.base import EndpointInfo

    conftest_mod = sys.modules[type(fake_provider).__module__]
    monkeypatch.setitem(
        conftest_mod.ENDPOINTS,
        "m/q",
        [EndpointInfo("pin-q", "Provider Q", frozenset({"resolution", "quality"}), 0.03)],
    )
    service = _service(tmp_path, fake_provider)
    record = service.create_run(
        _input(
            model_slugs=["m/q", "m/a"],
            count=1,
            model_params={"m/q": {"quality": "low"}, "m/a": {"quality": "low"}},
        )
    )
    asyncio.run(service.execute_run(record.id))

    by_model = {r.model: r for r in fake_provider.requests}
    assert by_model["m/q"].quality == "low"
    assert by_model["m/a"].quality is None
