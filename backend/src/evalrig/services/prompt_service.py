"""Prompt bank: seed-file loading, idempotent seeding, listing, add/edit.

User edits bump the prompt version, which is exactly what protects them
from the seed upsert (a seed row only overwrites strictly older versions).
"""

import hashlib
import json
import re
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy.orm import sessionmaker

from evalrig.providers.base import EndpointInfo, GenerationRequest, ImageProvider, ProviderError
from evalrig.storage.models import PromptRow
from evalrig.storage.repositories import PromptRepository, PromptSeed

_MEDIA_EXTENSIONS = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
    "image/svg+xml": ".svg",
    "image/gif": ".gif",
}


class PromptNotFoundError(Exception):
    pass


class PromptConflictError(Exception):
    pass


class PromptValidationError(Exception):
    pass


@dataclass(frozen=True)
class PromptInput:
    id: str | None
    label: str
    prompt: str
    tag: str | None = None


@dataclass(frozen=True)
class PromptPatch:
    label: str | None
    prompt: str | None
    tag: str | None = None
    update_tag: bool = False


def _clean_tag(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


def load_seed_file(path: Path) -> list[PromptSeed]:
    seeds: list[PromptSeed] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            seeds.append(PromptSeed.model_validate(json.loads(line)))
    return seeds


def _slugify(label: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")
    return slug[:80].strip("-") or "prompt"


def _require_text(value: str, field: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise PromptValidationError(f"{field} must not be blank")
    return cleaned


class PromptService:
    def __init__(
        self,
        session_factory: sessionmaker,
        seed_path: Path,
        *,
        provider: ImageProvider | None = None,
        image_dir: Path | None = None,
        sample_model: str = "black-forest-labs/flux-3-1-image",
    ) -> None:
        self._session_factory = session_factory
        self._seed_path = seed_path
        self._provider = provider
        self._image_dir = image_dir
        self._sample_model = sample_model

    def ensure_seeded(self) -> int:
        if not self._seed_path.exists():
            return 0
        seeds = load_seed_file(self._seed_path)
        with self._session_factory() as session:
            return PromptRepository(session).seed(seeds)

    def list_prompts(self) -> list[PromptRow]:
        with self._session_factory() as session:
            return PromptRepository(session).list_prompts()

    def create_prompt(self, request: PromptInput) -> PromptRow:
        label = _require_text(request.label, "label")
        prompt = _require_text(request.prompt, "prompt")
        with self._session_factory() as session:
            repo = PromptRepository(session)
            prompt_id = request.id
            if prompt_id is not None:
                if repo.get(prompt_id) is not None:
                    raise PromptConflictError(f"prompt id already exists: {prompt_id}")
            else:
                base_id = _slugify(label)
                prompt_id = base_id
                suffix = 2
                while repo.get(prompt_id) is not None:
                    prompt_id = f"{base_id}-{suffix}"
                    suffix += 1
            return repo.add(
                PromptRow(
                    id=prompt_id,
                    label=label,
                    tag=_clean_tag(request.tag),
                    prompt=prompt,
                    version=1,
                )
            )

    def update_prompt(self, prompt_id: str, patch: PromptPatch) -> PromptRow:
        if patch.label is None and patch.prompt is None and not patch.update_tag:
            raise PromptValidationError("nothing to update")
        with self._session_factory() as session:
            repo = PromptRepository(session)
            row = repo.get(prompt_id)
            if row is None:
                raise PromptNotFoundError(f"prompt not found: {prompt_id}")
            if patch.label is not None:
                row.label = _require_text(patch.label, "label")
            if patch.prompt is not None:
                row.prompt = _require_text(patch.prompt, "prompt")
            if patch.update_tag:
                row.tag = _clean_tag(patch.tag)
            row.version += 1
            return repo.save(row)

    async def _endpoints_for(self, model_slug: str) -> list[EndpointInfo]:
        if self._provider is None:
            return []
        try:
            return await self._provider.list_model_endpoints(model_slug)
        except ProviderError:
            return []

    def _store_sample_image(self, data: bytes, media_type: str | None) -> str:
        if self._image_dir is None:
            raise ProviderError("sample image directory is not configured")
        sha256 = hashlib.sha256(data).hexdigest()
        filename = f"{sha256}{_MEDIA_EXTENSIONS.get(media_type or '', '.png')}"
        path = self._image_dir / filename
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        return filename

    async def generate_sample(self, prompt_id: str, *, aspect_ratio: str = "4:3") -> PromptRow:
        """Generate and store a preview thumbnail for a prompt.

        Sample thumbnails stay on the prompts table rather than generations,
        so they never enter blind-eval queues or affect leaderboard stats.
        """
        if self._provider is None or self._image_dir is None:
            raise ProviderError("prompt sample generation is not configured")

        with self._session_factory() as session:
            row = PromptRepository(session).get(prompt_id)
            if row is None:
                raise PromptNotFoundError(f"prompt not found: {prompt_id}")
            prompt_text = row.prompt
            prompt_version = row.version

        endpoints = await self._endpoints_for(self._sample_model)
        endpoint = endpoints[0] if endpoints else None
        pinned_slug = endpoint.provider_slug if endpoint and endpoint.provider_slug else None
        supported = endpoint.supported_parameters if endpoint else frozenset()
        send_aspect = aspect_ratio if (not supported or "aspect_ratio" in supported) else None

        result = await self._provider.generate(
            GenerationRequest(
                model=self._sample_model,
                prompt=prompt_text,
                aspect_ratio=send_aspect,
                resolution=None,
                n=1,
                provider_only=(pinned_slug,) if pinned_slug else (),
                allow_fallbacks=pinned_slug is None,
            )
        )
        image = result.images[0]
        filename = self._store_sample_image(image.data, image.media_type)
        per_image_cost = (result.cost_usd or 0.0) / max(1, len(result.images))

        with self._session_factory() as session:
            repo = PromptRepository(session)
            row = repo.get(prompt_id)
            if row is None:
                raise PromptNotFoundError(f"prompt not found: {prompt_id}")
            row.sample_image_path = filename
            row.sample_model_slug = result.model
            row.sample_provider_name = result.provider_name
            row.sample_cost_usd = per_image_cost
            row.sample_prompt_version = prompt_version
            return repo.save(row)
