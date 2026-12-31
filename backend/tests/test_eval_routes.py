"""HTTP layer: blind pairs stay blind until a vote reveals model identity."""

import time
from pathlib import Path

from fastapi.testclient import TestClient

from evalrig.api.app import create_app
from evalrig.core.config import Settings


def _client(tmp_path: Path, fake_provider) -> TestClient:
    settings = Settings(
        database_url=f"sqlite:///{tmp_path}/eval-routes.db",
        data_dir=str(tmp_path / "data"),
        prompts_seed_path=str(tmp_path / "none.jsonl"),
    )
    return TestClient(create_app(settings, image_provider=fake_provider))


def _completed_run(client: TestClient) -> tuple[str, list[dict]]:
    response = client.post(
        "/api/runs",
        json={
            "prompt_text": "a red panda astronaut",
            "aspect_ratio": "1:1",
            "resolution": "1K",
            "count": 1,
            "model_slugs": ["m/a", "m/b"],
        },
    )
    assert response.status_code == 202
    run_id = response.json()["id"]
    for _ in range(50):
        run = client.get(f"/api/runs/{run_id}").json()
        if run["status"] in ("completed", "failed"):
            break
        time.sleep(0.05)
    assert run["status"] == "completed"
    generations = client.get(f"/api/generations?run_id={run_id}").json()
    assert len(generations) == 2
    return run_id, generations


def test_pairs_auto_created_when_run_completes(tmp_path: Path, fake_provider) -> None:
    client = _client(tmp_path, fake_provider)
    run_id, _generations = _completed_run(client)
    # No manual pair creation: finishing a two-model run already queued a pair.
    open_pairs = client.get("/api/eval/pairs").json()
    assert len(open_pairs) == 1
    created = client.post("/api/eval/pairs/from-run", json={"run_id": run_id})
    assert [p["id"] for p in created.json()] == [open_pairs[0]["id"]]


def test_pair_vote_lifecycle(tmp_path: Path, fake_provider) -> None:
    client = _client(tmp_path, fake_provider)
    run_id, generations = _completed_run(client)
    by_id = {g["id"]: g for g in generations}

    created = client.post(
        "/api/eval/pairs",
        json={
            "generation_a_id": generations[0]["id"],
            "generation_b_id": generations[1]["id"],
        },
    )
    assert created.status_code == 201
    pair = created.json()
    assert "model_slug" not in created.text  # blind: identity never leaks pre-vote
    assert {pair["left"]["generation_id"], pair["right"]["generation_id"]} == set(by_id)
    assert pair["prompt_text"] == "a red panda astronaut"

    open_pairs = client.get("/api/eval/pairs").json()
    assert [p["id"] for p in open_pairs] == [pair["id"]]

    voted = client.post(
        f"/api/eval/pairs/{pair['id']}/votes",
        json={"vote": "A", "reason_codes": ["adherence"], "note": "left wins"},
    )
    assert voted.status_code == 200
    reveal = voted.json()
    assert reveal["left"]["model_slug"] == by_id[pair["left"]["generation_id"]]["model_slug"]
    assert reveal["right"]["model_slug"] == by_id[pair["right"]["generation_id"]]["model_slug"]
    assert reveal["reason_codes"] == ["adherence"]
    assert client.get("/api/eval/pairs").json() == []  # decided pairs leave the queue
    assert (
        client.post(
            f"/api/eval/pairs/{pair['id']}/votes",
            json={"vote": "B", "reason_codes": [], "note": ""},
        ).status_code
        == 409
    )

    assert client.post(f"/api/eval/pairs/{pair['id']}/void").status_code == 204
    assert client.get("/api/eval/pairs").json() == []
    assert client.get("/api/leaderboard").json() == {"entries": []}
    assert client.post("/api/eval/pairs/nope/void").status_code == 404

    assert client.delete(f"/api/eval/pairs/{pair['id']}/votes").status_code == 204
    assert [p["id"] for p in client.get("/api/eval/pairs").json()] == [pair["id"]]

    from_run = client.post("/api/eval/pairs/from-run", json={"run_id": run_id})
    assert from_run.status_code == 201
    assert [p["id"] for p in from_run.json()] == [pair["id"]]  # deduped, not recreated


def test_pair_errors(tmp_path: Path, fake_provider) -> None:
    client = _client(tmp_path, fake_provider)
    _run_id, generations = _completed_run(client)
    gen_id = generations[0]["id"]

    assert (
        client.post(
            "/api/eval/pairs", json={"generation_a_id": gen_id, "generation_b_id": gen_id}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/eval/pairs", json={"generation_a_id": gen_id, "generation_b_id": "nope"}
        ).status_code
        == 404
    )
    assert client.post("/api/eval/pairs/from-run", json={"run_id": "nope"}).status_code == 404
    assert (
        client.post(
            "/api/eval/pairs/nope/votes", json={"vote": "A", "reason_codes": [], "note": ""}
        ).status_code
        == 404
    )
    assert client.delete("/api/eval/pairs/nope/votes").status_code == 404

    pair = client.post(
        "/api/eval/pairs",
        json={"generation_a_id": generations[0]["id"], "generation_b_id": generations[1]["id"]},
    ).json()
    assert (
        client.post(
            f"/api/eval/pairs/{pair['id']}/votes",
            json={"vote": "C", "reason_codes": [], "note": ""},
        ).status_code
        == 422
    )


def test_pair_exposes_prompt_tag(tmp_path: Path, fake_provider) -> None:
    client = _client(tmp_path, fake_provider)
    created_prompt = client.post(
        "/api/prompts",
        json={"label": "Hardware plate", "tag": "Text", "prompt": "SN: Q7X-492.8@K"},
    )
    assert created_prompt.status_code == 201
    prompt_id = created_prompt.json()["id"]

    run_resp = client.post(
        "/api/runs",
        json={
            "prompt_id": prompt_id,
            "aspect_ratio": "4:3",
            "resolution": "1K",
            "count": 1,
            "model_slugs": ["m/a", "m/b"],
        },
    )
    assert run_resp.status_code == 202
    run_id = run_resp.json()["id"]
    for _ in range(50):
        run = client.get(f"/api/runs/{run_id}").json()
        if run["status"] in ("completed", "failed"):
            break
        time.sleep(0.05)
    assert run["status"] == "completed"

    open_pairs = client.get("/api/eval/pairs").json()
    assert len(open_pairs) == 1
    assert open_pairs[0]["prompt_tag"] == "Text"
