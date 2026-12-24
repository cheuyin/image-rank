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
        "prompt": "one",
        "held_out": False,
        "version": 1,
    },
    {
        "id": "b",
        "label": "B",
        "prompt": "two",
        "held_out": True,
        "version": 1,
    },
    {
        "id": "c",
        "label": "C",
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
    assert held_out[0]["held_out"] is True

    dev = client.get("/api/prompts?held_out=false").json()
    assert [p["id"] for p in dev] == ["a", "c"]


def test_create_prompt_slugs_and_dedupes_id(tmp_path: Path) -> None:
    client = TestClient(create_app(_settings(tmp_path, ROWS)))

    created = client.post(
        "/api/prompts",
        json={"label": "My New Prompt!", "prompt": "a fox in snow", "held_out": True},
    )
    assert created.status_code == 201
    body = created.json()
    assert body["id"] == "my-new-prompt"
    assert body["version"] == 1
    assert body["held_out"] is True

    again = client.post(
        "/api/prompts", json={"label": "My New Prompt!", "prompt": "another fox"}
    )
    assert again.json()["id"] == "my-new-prompt-2"

    explicit = client.post(
        "/api/prompts", json={"id": "custom-1", "label": "Custom", "prompt": "a lighthouse"}
    )
    assert explicit.status_code == 201
    assert explicit.json()["id"] == "custom-1"

    duplicate = client.post(
        "/api/prompts", json={"id": "custom-1", "label": "Again", "prompt": "dup"}
    )
    assert duplicate.status_code == 409
    assert client.post(
        "/api/prompts", json={"id": "Bad Slug!", "label": "X", "prompt": "y"}
    ).status_code == 422
    assert client.post(
        "/api/prompts", json={"label": "   ", "prompt": "y"}
    ).status_code == 422


def test_update_prompt_bumps_version_and_validates(tmp_path: Path) -> None:
    client = TestClient(create_app(_settings(tmp_path, ROWS)))

    updated = client.patch("/api/prompts/a", json={"prompt": "one, edited"})
    assert updated.status_code == 200
    assert updated.json()["prompt"] == "one, edited"
    assert updated.json()["version"] == 2

    relabelled = client.patch("/api/prompts/a", json={"held_out": True})
    assert relabelled.json()["version"] == 3
    assert relabelled.json()["held_out"] is True

    assert client.patch("/api/prompts/nope", json={"label": "X"}).status_code == 404
    assert client.patch("/api/prompts/a", json={}).status_code == 422
    assert client.patch("/api/prompts/a", json={"prompt": "  "}).status_code == 422


def test_seed_never_clobbers_local_edits(tmp_path: Path) -> None:
    settings = _settings(tmp_path, ROWS)
    factory = make_session_factory(settings)
    client = TestClient(create_app(settings, session_factory=factory))
    client.patch("/api/prompts/a", json={"prompt": "my edited version"})

    # Restart: seed file still at version 1, edit (version 2) must survive.
    restarted = TestClient(create_app(settings, session_factory=factory))
    prompts = {p["id"]: p for p in restarted.get("/api/prompts").json()}
    assert prompts["a"]["prompt"] == "my edited version"

    # A strictly newer seed version is a deliberate bank upgrade: it lands.
    seed_file = tmp_path / "prompts.jsonl"
    upgraded = [dict(row) for row in ROWS]
    upgraded[0] = {**upgraded[0], "prompt": "seed v5", "version": 5}
    seed_file.write_text("\n".join(json.dumps(r) for r in upgraded), encoding="utf-8")
    upgraded_client = TestClient(create_app(settings, session_factory=factory))
    prompts = {p["id"]: p for p in upgraded_client.get("/api/prompts").json()}
    assert prompts["a"]["prompt"] == "seed v5"


def test_seed_is_idempotent_across_app_instances(tmp_path: Path) -> None:
    settings = _settings(tmp_path, ROWS)
    factory = make_session_factory(settings)
    create_app(settings, session_factory=factory)
    second = create_app(settings, session_factory=factory)
    client = TestClient(second)
    assert len(client.get("/api/prompts").json()) == 3
