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
        "version": 1,
    },
    {
        "id": "b",
        "label": "B",
        "prompt": "two",
        "version": 1,
    },
    {
        "id": "c",
        "label": "C",
        "prompt": "three",
        "version": 1,
    },
]


def test_list_prompts(tmp_path: Path) -> None:
    settings = _settings(tmp_path, ROWS)
    client = TestClient(create_app(settings))

    all_prompts = client.get("/api/prompts").json()
    assert [p["id"] for p in all_prompts] == ["a", "b", "c"]
    assert all("held_out" not in p for p in all_prompts)


def test_create_prompt_slugs_and_dedupes_id(tmp_path: Path) -> None:
    client = TestClient(create_app(_settings(tmp_path, ROWS)))

    created = client.post(
        "/api/prompts",
        json={"label": "My New Prompt!", "prompt": "a fox in snow"},
    )
    assert created.status_code == 201
    body = created.json()
    assert body["id"] == "my-new-prompt"
    assert body["version"] == 1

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

    relabelled = client.patch("/api/prompts/a", json={"label": "A renamed"})
    assert relabelled.json()["version"] == 3
    assert relabelled.json()["label"] == "A renamed"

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


def test_generate_prompt_sample_stores_preview_separate_from_generations(
    tmp_path: Path, fake_provider
) -> None:
    seed_file = tmp_path / "prompts.jsonl"
    seed_file.write_text("\n".join(json.dumps(r) for r in ROWS), encoding="utf-8")
    settings = Settings(
        database_url=f"sqlite:///{tmp_path}/sample.db",
        data_dir=str(tmp_path / "data"),
        prompts_seed_path=str(seed_file),
        prompt_sample_model="m/b",
    )
    client = TestClient(create_app(settings, image_provider=fake_provider))

    response = client.post("/api/prompts/a/sample")
    assert response.status_code == 200
    body = response.json()
    assert body["sample_image_url"] is not None
    assert body["sample_image_url"].startswith("/api/images/")
    assert body["sample_model_slug"] == "m/b"
    assert body["sample_provider_name"] == "FakeProvider"
    assert body["sample_cost_usd"] == 0.04
    assert body["sample_prompt_version"] == 1

    # Provider received pinned endpoint with aspect_ratio and no resolution.
    req = fake_provider.requests[-1]
    assert req.model == "m/b"
    assert req.provider_only == ("pin-b",)
    assert req.aspect_ratio == "4:3"
    assert req.resolution is None

    # Image bytes are served by the existing images endpoint.
    img = client.get(body["sample_image_url"])
    assert img.status_code == 200
    assert img.content.startswith(b"\x89PNG")

    # Preview never leaks into eval generations.
    assert client.get("/api/generations").json() == []

    # Editing the prompt bumps version without wiping the old sample metadata.
    edited = client.patch("/api/prompts/a", json={"prompt": "one, revised"}).json()
    assert edited["version"] == 2
    assert edited["sample_prompt_version"] == 1
    assert edited["sample_image_url"] == body["sample_image_url"]


def test_generate_prompt_sample_error_statuses(tmp_path: Path, fake_provider) -> None:
    seed_file = tmp_path / "prompts.jsonl"
    seed_file.write_text("\n".join(json.dumps(r) for r in ROWS), encoding="utf-8")
    settings = Settings(
        database_url=f"sqlite:///{tmp_path}/sample-err.db",
        data_dir=str(tmp_path / "data"),
        prompts_seed_path=str(seed_file),
        prompt_sample_model="m/fail",
    )
    client = TestClient(create_app(settings, image_provider=fake_provider))

    assert client.post("/api/prompts/missing/sample").status_code == 404
    assert client.post("/api/prompts/a/sample").status_code == 502


def test_prompt_tag_create_update_and_clear(tmp_path: Path) -> None:
    client = TestClient(create_app(_settings(tmp_path, ROWS)))

    created = client.post(
        "/api/prompts",
        json={"label": "Orbital mechanic", "tag": "  Portrait  ", "prompt": "a portrait"},
    )
    assert created.status_code == 201
    assert created.json()["tag"] == "Portrait"
    pid = created.json()["id"]

    # Updating only label preserves existing tag.
    renamed = client.patch(f"/api/prompts/{pid}", json={"label": "Mechanic"})
    assert renamed.status_code == 200
    assert renamed.json()["tag"] == "Portrait"

    # Explicit blank tag clears it to null.
    cleared = client.patch(f"/api/prompts/{pid}", json={"tag": "   "})
    assert cleared.status_code == 200
    assert cleared.json()["tag"] is None

    # Explicit null clears tag too.
    retagged = client.patch(f"/api/prompts/{pid}", json={"tag": "Stress"})
    assert retagged.json()["tag"] == "Stress"
    nulled = client.patch(f"/api/prompts/{pid}", json={"tag": None})
    assert nulled.json()["tag"] is None
