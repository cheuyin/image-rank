"""HTTP layer: POST /runs (202 + background execution), poll, serve image."""

import time
from pathlib import Path

from fastapi.testclient import TestClient

from evalrig.api.app import create_app
from evalrig.core.config import Settings


def _client(tmp_path: Path, fake_provider) -> TestClient:
    settings = Settings(
        database_url=f"sqlite:///{tmp_path}/routes.db",
        data_dir=str(tmp_path / "data"),
        prompts_seed_path=str(tmp_path / "none.jsonl"),
    )
    return TestClient(create_app(settings, image_provider=fake_provider))


def test_run_lifecycle_and_image_serving(tmp_path: Path, fake_provider) -> None:
    client = _client(tmp_path, fake_provider)
    response = client.post(
        "/api/runs",
        json={
            "prompt_text": "a red panda astronaut",
            "category": "Portraits",
            "aspect_ratio": "1:1",
            "resolution": "1K",
            "count": 1,
            "model_slugs": ["m/a"],
        },
    )
    assert response.status_code == 202
    run_id = response.json()["id"]

    run = {}
    for _ in range(50):
        run = client.get(f"/api/runs/{run_id}").json()
        if run["status"] in ("completed", "failed"):
            break
        time.sleep(0.05)
    assert run["status"] == "completed"
    assert run["total_cost_usd"] == 0.05

    generations = client.get(f"/api/generations?run_id={run_id}").json()
    assert len(generations) == 1
    assert generations[0]["aspect_ratio"] == "1:1"
    assert generations[0]["provider_name"] == "FakeProvider"

    image = client.get(generations[0]["image_url"])
    assert image.status_code == 200
    assert image.content.startswith(b"\x89PNG")

    runs = client.get("/api/runs").json()
    assert [r["id"] for r in runs] == [run_id]
    assert runs[0]["model_slugs"] == ["m/a"]
    assert runs[0]["prompt_text"] == "a red panda astronaut"

    assert client.get("/api/runs/nope").status_code == 404
    assert client.get("/api/images/../../etc-passwd").status_code in (404, 405)


def test_run_requires_prompt(tmp_path: Path, fake_provider) -> None:
    client = _client(tmp_path, fake_provider)
    response = client.post(
        "/api/runs",
        json={"category": "Portraits", "model_slugs": ["m/a"]},
    )
    assert response.status_code == 422
