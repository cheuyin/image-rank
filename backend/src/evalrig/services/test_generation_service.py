"""Direct test generations for the Generate page.

Isolated from generation_runs, generations, eval_pairs, and data/images/ so
ad-hoc testing never affects blind-eval queues or leaderboard statistics.
"""

import hashlib
import re
import time
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy.orm import sessionmaker

from evalrig.providers.base import (
    EndpointInfo,
    GenerationRequest,
    ImageProvider,
    ProviderError,
)
from evalrig.services.cost_estimator import (
    CostEstimate,
    HistoricalCostStats,
    estimate_endpoint_cost,
)
from evalrig.storage.models import RunStatus, TestGenerationRow
from evalrig.storage.repositories import TestGenerationRepository

_MODEL_SLUG_RE = re.compile(r"^[A-Za-z0-9._-]+/[A-Za-z0-9._:-]+$")
_FILENAME_RE = re.compile(r"^[a-f0-9]{64}\.(png|jpg|jpeg|webp|svg|gif)$")
_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")
_MEDIA_EXTENSIONS = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
    "image/svg+xml": ".svg",
    "image/gif": ".gif",
}


class TestGenerationError(Exception):
    """Base error for direct test generation operations."""


class TestGenerationNotFoundError(TestGenerationError):
    pass


class TestGenerationValidationError(TestGenerationError):
    pass


class TestGenerationConflictError(TestGenerationError):
    pass


@dataclass(frozen=True)
class ModelOptionsRecord:
    model_slug: str
    provider_slug: str | None
    provider_name: str | None
    supports_aspect_ratio: bool
    aspect_ratios: tuple[str, ...]
    supports_quality: bool
    qualities: tuple[str, ...]
    supports_resolution: bool
    resolutions: tuple[str, ...]
    is_token_billed: bool


@dataclass(frozen=True)
class TestGenerationInput:
    model_slug: str
    prompt_text: str
    aspect_ratio: str | None = None
    resolution: str | None = None
    quality: str | None = None


@dataclass(frozen=True)
class TestGenerationRecord:
    id: str
    model_slug: str
    provider_name: str | None
    prompt_text: str
    aspect_ratio: str | None
    resolution: str | None
    quality: str | None
    status: str
    error: str | None
    width: int | None
    height: int | None
    image_filename: str | None
    media_type: str | None
    estimated_cost_usd: float | None
    cost_usd: float | None
    latency_ms: float | None
    provider_generation_id: str | None
    created_at: datetime
    completed_at: datetime | None
    expires_at: datetime


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _validate_model_slug(model_slug: str) -> str:
    cleaned = model_slug.strip()
    if not _MODEL_SLUG_RE.fullmatch(cleaned):
        raise TestGenerationValidationError(f"invalid model slug: {model_slug}")
    return cleaned


def _clean_optional(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


def _slugify_filename_part(value: str) -> str:
    cleaned = _NON_ALNUM_RE.sub("-", value.lower()).strip("-")
    return cleaned[:48].strip("-") or "test-image"


class TestGenerationService:
    def __init__(
        self,
        session_factory: sessionmaker,
        provider: ImageProvider,
        image_dir: Path,
        *,
        retention_days: int = 7,
        options_cache_ttl_seconds: int = 300,
        now_fn: Callable[[], datetime] | None = None,
    ) -> None:
        self._session_factory = session_factory
        self._provider = provider
        self._image_dir = image_dir
        self._retention_days = retention_days
        self._cache_ttl = options_cache_ttl_seconds
        self._now = now_fn or (lambda: datetime.now(UTC))
        self._endpoint_cache: dict[str, tuple[float, list[EndpointInfo]]] = {}

    @property
    def image_dir(self) -> Path:
        return self._image_dir

    def _to_record(self, row: TestGenerationRow) -> TestGenerationRecord:
        created_at = _as_utc(row.created_at) or self._now()
        completed_at = _as_utc(row.completed_at)
        expires_at = created_at + timedelta(days=self._retention_days)
        return TestGenerationRecord(
            id=row.id,
            model_slug=row.model_slug,
            provider_name=row.provider_name,
            prompt_text=row.prompt_text,
            aspect_ratio=row.aspect_ratio,
            resolution=row.resolution,
            quality=row.quality,
            status=row.status.value,
            error=row.error,
            width=row.width,
            height=row.height,
            image_filename=row.image_filename,
            media_type=row.media_type,
            estimated_cost_usd=row.estimated_cost_usd,
            cost_usd=row.cost_usd,
            latency_ms=row.latency_ms,
            provider_generation_id=row.provider_generation_id,
            created_at=created_at,
            completed_at=completed_at,
            expires_at=expires_at,
        )

    async def _endpoints_for(
        self, model_slug: str, *, refresh: bool = False
    ) -> list[EndpointInfo]:
        now_mono = time.monotonic()
        if not refresh:
            cached = self._endpoint_cache.get(model_slug)
            if cached is not None and (now_mono - cached[0]) < self._cache_ttl:
                return cached[1]
        endpoints = await self._provider.list_model_endpoints(model_slug)
        self._endpoint_cache[model_slug] = (now_mono, endpoints)
        return endpoints

    def _historical_stats(
        self, model_slug: str, quality: str | None
    ) -> HistoricalCostStats | None:
        with self._session_factory() as session:
            stats = TestGenerationRepository(session).historical_cost_stats(
                model_slug, quality=quality
            )
        if stats is None:
            return None
        avg_cost, min_cost, max_cost, count, matched_quality = stats
        return HistoricalCostStats(
            avg_cost_usd=avg_cost,
            min_cost_usd=min_cost,
            max_cost_usd=max_cost,
            sample_count=count,
            matched_quality=matched_quality,
        )

    def _store_image(self, data: bytes, media_type: str | None) -> tuple[str, str]:
        sha256 = hashlib.sha256(data).hexdigest()
        filename = f"{sha256}{_MEDIA_EXTENSIONS.get(media_type or '', '.png')}"
        path = self._image_dir / filename
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        return filename, sha256

    def startup_maintenance(self) -> tuple[int, int]:
        """Mark interrupted jobs failed and purge expired rows/files."""
        with self._session_factory() as session:
            failed_count = TestGenerationRepository(session).fail_stale_active(
                error="interrupted by server restart",
                completed_at=self._now(),
            )
        purged_count = self.purge_expired()
        return failed_count, purged_count

    async def get_model_options(
        self, model_slug: str, *, refresh: bool = False
    ) -> ModelOptionsRecord:
        slug = _validate_model_slug(model_slug)
        endpoints = await self._endpoints_for(slug, refresh=refresh)
        endpoint = endpoints[0] if endpoints else None
        if endpoint is None:
            return ModelOptionsRecord(
                model_slug=slug,
                provider_slug=None,
                provider_name=None,
                supports_aspect_ratio=False,
                aspect_ratios=(),
                supports_quality=False,
                qualities=(),
                supports_resolution=False,
                resolutions=(),
                is_token_billed=False,
            )
        params = endpoint.supported_parameters
        values = endpoint.parameter_values
        return ModelOptionsRecord(
            model_slug=slug,
            provider_slug=endpoint.provider_slug or None,
            provider_name=endpoint.provider_name,
            supports_aspect_ratio="aspect_ratio" in params,
            aspect_ratios=values.get("aspect_ratio", ()),
            supports_quality="quality" in params,
            qualities=values.get("quality", ()),
            supports_resolution="resolution" in params,
            resolutions=values.get("resolution", ()),
            is_token_billed=endpoint.is_token_billed,
        )

    async def estimate_cost(
        self,
        model_slug: str,
        *,
        quality: str | None = None,
        resolution: str | None = None,
        aspect_ratio: str | None = None,
    ) -> CostEstimate:
        slug = _validate_model_slug(model_slug)
        q = _clean_optional(quality)
        r = _clean_optional(resolution)
        a = _clean_optional(aspect_ratio)
        endpoints = await self._endpoints_for(slug)
        endpoint = endpoints[0] if endpoints else None
        history = self._historical_stats(slug, q)
        return estimate_endpoint_cost(
            slug,
            endpoint,
            quality=q,
            resolution=r,
            aspect_ratio=a,
            history=history,
        )

    async def enqueue(self, request: TestGenerationInput) -> TestGenerationRecord:
        slug = _validate_model_slug(request.model_slug)
        prompt_text = request.prompt_text.strip()
        if not prompt_text:
            raise TestGenerationValidationError("prompt_text must not be blank")
        if len(prompt_text) > 4000:
            raise TestGenerationValidationError("prompt_text exceeds 4000 characters")

        aspect_ratio = _clean_optional(request.aspect_ratio)
        resolution = _clean_optional(request.resolution)
        quality = _clean_optional(request.quality)

        endpoints = await self._endpoints_for(slug)
        endpoint = endpoints[0] if endpoints else None
        if endpoint is not None:
            for name, value in (
                ("aspect_ratio", aspect_ratio),
                ("resolution", resolution),
                ("quality", quality),
            ):
                if value is None:
                    continue
                if name not in endpoint.supported_parameters:
                    raise TestGenerationValidationError(
                        f"{slug} does not support parameter: {name}"
                    )
                allowed = endpoint.parameter_values.get(name)
                if allowed and value not in allowed:
                    raise TestGenerationValidationError(
                        f"unsupported {name} '{value}' for {slug}"
                    )

        history = self._historical_stats(slug, quality)
        estimate = estimate_endpoint_cost(
            slug,
            endpoint,
            quality=quality,
            resolution=resolution,
            aspect_ratio=aspect_ratio,
            history=history,
        )
        pinned_slug = endpoint.provider_slug if endpoint and endpoint.provider_slug else None
        row = TestGenerationRow(
            model_slug=slug,
            provider_name=endpoint.provider_name if endpoint else None,
            provider_slug=pinned_slug,
            prompt_text=prompt_text,
            aspect_ratio=aspect_ratio,
            resolution=resolution,
            quality=quality,
            status=RunStatus.QUEUED,
            estimated_cost_usd=estimate.estimated_cost_usd,
            created_at=self._now(),
        )
        with self._session_factory() as session:
            created = TestGenerationRepository(session).create(row)
            return self._to_record(created)

    async def execute(self, generation_id: str) -> None:
        with self._session_factory() as session:
            repo = TestGenerationRepository(session)
            row = repo.get(generation_id)
            if row is None:
                return
            repo.mark_running(row)
            model_slug = row.model_slug
            prompt_text = row.prompt_text
            aspect_ratio = row.aspect_ratio
            resolution = row.resolution
            quality = row.quality
            pinned_slug = row.provider_slug

        request = GenerationRequest(
            model=model_slug,
            prompt=prompt_text,
            aspect_ratio=aspect_ratio,
            resolution=resolution,
            quality=quality,
            n=1,
            provider_only=(pinned_slug,) if pinned_slug else (),
            allow_fallbacks=pinned_slug is None,
        )
        try:
            result = await self._provider.generate(request)
        except ProviderError as exc:
            self._fail(generation_id, str(exc))
            self.purge_expired()
            return
        except Exception as exc:
            self._fail(generation_id, f"unexpected error: {exc}")
            self.purge_expired()
            return

        image = result.images[0]
        filename, sha256 = self._store_image(image.data, image.media_type)
        per_image_cost = (
            result.cost_usd / max(1, len(result.images)) if result.cost_usd is not None else None
        )
        with self._session_factory() as session:
            repo = TestGenerationRepository(session)
            row = repo.get(generation_id)
            if row is not None:
                repo.mark_completed(
                    row,
                    provider_name=result.provider_name or row.provider_name,
                    width=image.width,
                    height=image.height,
                    image_filename=filename,
                    sha256=sha256,
                    media_type=image.media_type,
                    cost_usd=per_image_cost,
                    latency_ms=result.latency_ms,
                    provider_generation_id=result.generation_id,
                    completed_at=self._now(),
                )
        self.purge_expired()

    def _fail(self, generation_id: str, error: str) -> None:
        with self._session_factory() as session:
            repo = TestGenerationRepository(session)
            row = repo.get(generation_id)
            if row is not None:
                repo.mark_failed(row, error=error, completed_at=self._now())

    def get(self, generation_id: str) -> TestGenerationRecord | None:
        with self._session_factory() as session:
            row = TestGenerationRepository(session).get(generation_id)
            return self._to_record(row) if row is not None else None

    def list_recent(self, limit: int = 100) -> list[TestGenerationRecord]:
        self.purge_expired()
        clamped = max(1, min(limit, 500))
        cutoff = self._now() - timedelta(days=self._retention_days)
        with self._session_factory() as session:
            rows = TestGenerationRepository(session).list_since(cutoff, limit=clamped)
            return [self._to_record(row) for row in rows]

    def delete(self, generation_id: str) -> None:
        with self._session_factory() as session:
            repo = TestGenerationRepository(session)
            row = repo.get(generation_id)
            if row is None:
                raise TestGenerationNotFoundError(f"test generation not found: {generation_id}")
            if row.status in (RunStatus.QUEUED, RunStatus.RUNNING):
                raise TestGenerationConflictError(
                    "cannot delete an in-flight test generation"
                )
            filename = row.image_filename
            repo.delete_row(row)
            if filename and repo.count_by_filename(filename) == 0:
                (self._image_dir / filename).unlink(missing_ok=True)

    def purge_expired(self) -> int:
        cutoff = self._now() - timedelta(days=self._retention_days)
        with self._session_factory() as session:
            repo = TestGenerationRepository(session)
            deleted, filenames = repo.delete_expired(cutoff)
            for filename in filenames:
                if repo.count_by_filename(filename) == 0:
                    (self._image_dir / filename).unlink(missing_ok=True)
        return deleted

    def resolve_image_path(self, filename: str) -> Path | None:
        if not _FILENAME_RE.fullmatch(filename):
            return None
        path = self._image_dir / filename
        return path if path.is_file() else None

    def build_download_filename(self, filename: str) -> str:
        ext = Path(filename).suffix
        with self._session_factory() as session:
            row = TestGenerationRepository(session).latest_by_filename(filename)
        if row is None:
            return f"test-image-{filename[:8]}{ext}"
        slug = _slugify_filename_part(row.model_slug)
        created_at = _as_utc(row.created_at) or self._now()
        stamp = created_at.strftime("%Y%m%d-%H%M%S")
        short_id = row.id.split("-")[0][:8]
        return f"{slug}-{stamp}-{short_id}{ext}"
