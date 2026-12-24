"""Prompt bank: seed-file loading, idempotent seeding, listing, add/edit.

User edits bump the prompt version, which is exactly what protects them
from the seed upsert (a seed row only overwrites strictly older versions).
"""

import json
import re
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy.orm import sessionmaker

from evalrig.storage.models import PromptRow
from evalrig.storage.repositories import PromptRepository, PromptSeed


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
    held_out: bool


@dataclass(frozen=True)
class PromptPatch:
    label: str | None
    prompt: str | None
    held_out: bool | None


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
    def __init__(self, session_factory: sessionmaker, seed_path: Path) -> None:
        self._session_factory = session_factory
        self._seed_path = seed_path

    def ensure_seeded(self) -> int:
        if not self._seed_path.exists():
            return 0
        seeds = load_seed_file(self._seed_path)
        with self._session_factory() as session:
            return PromptRepository(session).seed(seeds)

    def list_prompts(self, held_out: bool | None = None) -> list[PromptRow]:
        with self._session_factory() as session:
            return PromptRepository(session).list_prompts(held_out)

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
                    prompt=prompt,
                    held_out=request.held_out,
                    version=1,
                )
            )

    def update_prompt(self, prompt_id: str, patch: PromptPatch) -> PromptRow:
        if patch.label is None and patch.prompt is None and patch.held_out is None:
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
            if patch.held_out is not None:
                row.held_out = patch.held_out
            row.version += 1
            return repo.save(row)
