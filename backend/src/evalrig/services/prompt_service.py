"""Prompt bank: seed-file loading, idempotent seeding, listing."""

import json
from pathlib import Path

from sqlalchemy.orm import sessionmaker

from evalrig.storage.models import PromptRow
from evalrig.storage.repositories import PromptRepository, PromptSeed


def load_seed_file(path: Path) -> list[PromptSeed]:
    seeds: list[PromptSeed] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            seeds.append(PromptSeed.model_validate(json.loads(line)))
    return seeds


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
