"""Generation runs: create a queued run, execute it against the provider
(pinned endpoint), store image bytes by content
hash, and freeze provenance on every generation row."""

import hashlib
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from sqlalchemy.orm import sessionmaker

from evalrig.providers.base import (
    EndpointInfo,
    GenerationRequest,
    ImageProvider,
    ProviderError,
)
from evalrig.services.eval_service import EvalService
from evalrig.storage.models import GenerationRow, GenerationRunRow
from evalrig.storage.repositories import GenerationRepository

_MEDIA_EXTENSIONS = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
    "image/svg+xml": ".svg",
    "image/gif": ".gif",
}


@dataclass(frozen=True)
class RunInput:
    prompt_text: str
    prompt_id: str | None
    aspect_ratio: str
    resolution: str
    count: int
    model_slugs: list[str]
    model_params: dict[str, dict[str, str]] | None = None


@dataclass(frozen=True)
class RunRecord:
    id: str
    status: str
    prompt_id: str | None
    prompt_text: str
    aspect_ratio: str
    resolution: str
    count: int
    model_slugs: list[str]
    total_cost_usd: float
    error: str | None
    created_at: datetime
    completed_at: datetime | None


@dataclass(frozen=True)
class GenerationRecord:
    id: str
    run_id: str
    model_slug: str
    provider_name: str | None
    prompt_text: str
    aspect_ratio: str | None
    resolution: str | None
    width: int | None
    height: int | None
    image_filename: str
    media_type: str | None
    cost_usd: float
    latency_ms: float | None
    created_at: datetime


def _run_record(row: GenerationRunRow) -> RunRecord:
    params = row.params_json or {}
    return RunRecord(
        id=row.id,
        status=row.status.value,
        prompt_id=row.prompt_id,
        prompt_text=row.prompt_text,
        aspect_ratio=row.aspect_ratio,
        resolution=row.resolution,
        count=int(params.get("count", 1)),
        model_slugs=list(params.get("model_slugs", [])),
        total_cost_usd=row.total_cost_usd,
        error=row.error,
        created_at=row.created_at,
        completed_at=row.completed_at,
    )


def _generation_record(row: GenerationRow) -> GenerationRecord:
    return GenerationRecord(
        id=row.id,
        run_id=row.run_id,
        model_slug=row.model_slug,
        provider_name=row.provider_name,
        prompt_text=row.prompt_text,
        aspect_ratio=row.aspect_ratio,
        resolution=row.resolution,
        width=row.width,
        height=row.height,
        image_filename=Path(row.image_path).name,
        media_type=row.media_type,
        cost_usd=row.cost_usd,
        latency_ms=row.latency_ms,
        created_at=row.created_at,
    )


class GenerationService:
    def __init__(
        self,
        session_factory: sessionmaker,
        provider: ImageProvider,
        image_dir: Path,
        budget_usd: float | None = None,
        eval_service: EvalService | None = None,
    ) -> None:
        self._session_factory = session_factory
        self._provider = provider
        self._image_dir = image_dir
        self._budget_usd = budget_usd
        self._eval_service = eval_service

    @property
    def image_dir(self) -> Path:
        return self._image_dir

    def create_run(self, request: RunInput) -> RunRecord:
        params: dict[str, object] = {
            "model_slugs": list(request.model_slugs),
            "count": request.count,
        }
        if request.model_params:
            params["model_params"] = {
                slug: dict(opts) for slug, opts in request.model_params.items()
            }
        row = GenerationRunRow(
            prompt_id=request.prompt_id,
            prompt_text=request.prompt_text,
            aspect_ratio=request.aspect_ratio,
            resolution=request.resolution,
            params_json=params,
        )
        with self._session_factory() as session:
            created = GenerationRepository(session).create_run(row)
            return _run_record(created)

    def get_run(self, run_id: str) -> RunRecord | None:
        with self._session_factory() as session:
            row = GenerationRepository(session).get_run(run_id)
            return _run_record(row) if row else None

    def list_runs(self, limit: int = 20) -> list[RunRecord]:
        with self._session_factory() as session:
            rows = GenerationRepository(session).list_runs(limit=limit)
            return [_run_record(r) for r in rows]

    def list_generations(
        self, run_id: str | None = None, limit: int = 100
    ) -> list[GenerationRecord]:
        with self._session_factory() as session:
            rows = GenerationRepository(session).list_generations(run_id=run_id, limit=limit)
            return [_generation_record(r) for r in rows]

    async def _endpoints_for(self, model_slug: str) -> list[EndpointInfo]:
        try:
            return await self._provider.list_model_endpoints(model_slug)
        except ProviderError:
            return []

    def _store_image(self, data: bytes, media_type: str | None) -> tuple[str, str]:
        sha256 = hashlib.sha256(data).hexdigest()
        filename = f"{sha256}{_MEDIA_EXTENSIONS.get(media_type or '', '.png')}"
        path = self._image_dir / filename
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        return filename, sha256

    async def execute_run(self, run_id: str) -> None:
        with self._session_factory() as session:
            repo = GenerationRepository(session)
            run = repo.get_run(run_id)
            if run is None:
                return
            repo.mark_running(run)
            prompt_text = run.prompt_text
            aspect_ratio = run.aspect_ratio
            resolution = run.resolution
            params = run.params_json or {}
            model_slugs: list[str] = list(params.get("model_slugs", []))
            count = int(params.get("count", 1))
            model_params: dict[str, dict[str, str]] = dict(params.get("model_params") or {})

        errors: list[str] = []
        total_cost = 0.0
        successes = 0
        budget_hit = False

        for model_slug in model_slugs:
            if budget_hit:
                break
            endpoints = await self._endpoints_for(model_slug)
            endpoint = endpoints[0] if endpoints else None
            pinned_slug = endpoint.provider_slug if endpoint and endpoint.provider_slug else None
            supported = endpoint.supported_parameters if endpoint else frozenset()
            per_model = model_params.get(model_slug) or {}
            raw_quality = per_model.get("quality")
            send_quality = raw_quality if (not supported or "quality" in supported) else None
            for _i in range(count):
                if self._budget_usd is not None and total_cost >= self._budget_usd:
                    errors.append(f"budget cap reached (${self._budget_usd:.2f})")
                    budget_hit = True
                    break
                request = GenerationRequest(
                    model=model_slug,
                    prompt=prompt_text,
                    aspect_ratio=aspect_ratio,
                    resolution=resolution,
                    quality=send_quality,
                    n=1,
                    provider_only=(pinned_slug,) if pinned_slug else (),
                    allow_fallbacks=pinned_slug is None,
                )
                try:
                    result = await self._provider.generate(request)
                except ProviderError as exc:
                    errors.append(f"{model_slug}: {exc}")
                    continue
                per_image_cost = (result.cost_usd or 0.0) / max(1, len(result.images))
                for image in result.images:
                    filename, sha256 = self._store_image(image.data, image.media_type)
                    with self._session_factory() as session:
                        GenerationRepository(session).add_generation(
                            GenerationRow(
                                run_id=run_id,
                                model_slug=model_slug,
                                provider_name=result.provider_name,
                                prompt_text=prompt_text,
                                aspect_ratio=aspect_ratio,
                                resolution=resolution,
                                width=image.width,
                                height=image.height,
                                image_path=filename,
                                sha256=sha256,
                                media_type=image.media_type,
                                cost_usd=per_image_cost,
                                latency_ms=result.latency_ms,
                                provider_generation_id=result.generation_id,
                            )
                        )
                    total_cost += per_image_cost
                    successes += 1

        with self._session_factory() as session:
            repo = GenerationRepository(session)
            run = repo.get_run(run_id)
            if run is not None:
                repo.finish_run(
                    run,
                    total_cost_usd=total_cost,
                    error="; ".join(errors) if errors else None,
                    completed=successes > 0,
                )

        # Pairs are created only after the run is durably finished, so a
        # pairing failure cannot mark a successful generation as failed.
        if successes > 0 and self._eval_service is not None:
            self._eval_service.create_pairs_for_run(run_id)
