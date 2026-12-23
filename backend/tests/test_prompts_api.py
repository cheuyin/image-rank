"""Prompts API against a temp DB + temp seed file."""

import json
from pathlib import Path

from fastapi.testclient import TestClient

from evalrig.api.app import create_app
from evalrig.core.config import Settings
from evalrig.storage.database import make_session_factory


def _settings(tmp_path: Path, seed_rows: list[dict]) -> Settings:
    seed_file = tmp_path / "prompts.jsonl"
    seed_file.write_text("\n".join(json.dumps(r) for r in seed_rows), encoding="utf-8")
    return Settings(
        database_url=f"sqlite:///{tmp_path}/api.db",
        prompts_seed_path=str(seed_file),
    )


ROWS = [
    {
        "id": "a",
        "label": "A",
        "category": "Portraits",
        "prompt": "one",
        "held_out": False,
        "version": 1,
    },
    {
        "id": "b",
        "label": "B",
        "category": "Landscapes",
        "prompt": "two",
        "held_out": True,
        "version": 1,
    },
    {
        "id": "c",
        "label": "C",
        "category": "Products",
        "prompt": "three",
        "held_out": False,
        "version": 1,
    },
]


def test_list_and_filter_prompts(tmp_path: Path) -> None:
    settings = _settings(tmp_path, ROWS)
    client = TestClient(create_app(settings))

    all_prompts = client.get("/api/prompts").json()
    assert [p["id"] for p in all_prompts] == ["a", "b", "c"]

    held_out = client.get("/api/prompts?held_out=true").json()
    assert [p["id"] for p in held_out] == ["b"]
    assert held_out[0]["category"] == "Landscapes"
    assert held_out[0]["held_out"] is True

    dev = client.get("/api/prompts?held_out=false").json()
    assert [p["id"] for p in dev] == ["a", "c"]


def test_seed_is_idempotent_across_app_instances(tmp_path: Path) -> None:
    settings = _settings(tmp_path, ROWS)
    factory = make_session_factory(settings)
    create_app(settings, session_factory=factory)
    second = create_app(settings, session_factory=factory)
    client = TestClient(second)
    assert len(client.get("/api/prompts").json()) == 3
