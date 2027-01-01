"""Roster league: discovery screening, suggestions, qualifying lifecycle."""

import json
import time
from pathlib import Path

from fastapi.testclient import TestClient

from evalrig.api.app import create_app
from evalrig.core.config import Settings
from evalrig.providers.base import EndpointInfo, ImageModelInfo
from evalrig.storage.models import GenerationRow, GenerationRunRow
from evalrig.storage.repositories import GenerationRepository
from tests.conftest import ENDPOINTS, FakeImageProvider

CHALLENGER = "openai/gpt-test"


class StubCatalogProvider(FakeImageProvider):
    def __init__(self, models: list[ImageModelInfo]) -> None:
        super().__init__()
        self._models = models

    async def list_image_models(self) -> list[ImageModelInfo]:
        return self._models


def _client(tmp_path: Path, provider, prompts: list[dict] | None = None) -> TestClient:
    seed_file = tmp_path / "prompts.jsonl"
    rows = prompts or [
        {"id": "p1", "label": "One", "prompt": "a cat", "version": 1},
        {"id": "p2", "label": "Two", "prompt": "a hill", "version": 1},
        {"id": "p3", "label": "Three", "prompt": "a lake", "version": 1},
    ]
    seed_file.write_text("\n".join(json.dumps(r) for r in rows), encoding="utf-8")
    settings = Settings(
        database_url=f"sqlite:///{tmp_path}/roster.db",
        data_dir=str(tmp_path / "data"),
        prompts_seed_path=str(seed_file),
    )
    return TestClient(create_app(settings, image_provider=provider))


def _seed_generation(tmp_path: Path, client: TestClient, slug: str, sha_char: str) -> None:
    factory = client.app.state.session_factory
    with factory() as session:
        gens = GenerationRepository(session)
        run = gens.create_run(
            GenerationRunRow(
                prompt_text="a cat",
                aspect_ratio="1:1",
                resolution="1K",
                params_json={"model_slugs": [slug], "count": 1},
            )
        )
        gens.add_generation(
            GenerationRow(
                run_id=run.id,
                model_slug=slug,
                prompt_text="a cat",
                aspect_ratio="1:1",
                resolution="1K",
                image_path=f"{sha_char}.png",
                sha256=sha_char * 64,
            )
        )


def test_roster_seeds_from_generations(tmp_path: Path) -> None:
    client = _client(tmp_path, FakeImageProvider())
    _seed_generation(tmp_path, client, "m/a", "a")
    _seed_generation(tmp_path, client, "m/b", "b")

    roster = client.get("/api/roster").json()
    active = {e["model_slug"] for e in roster["entries"] if e["status"] == "active"}
    assert active == {"m/a", "m/b"}
    assert roster["target_size"] == 9


def test_sync_proposes_matching_text_models_from_any_lab_once(tmp_path: Path) -> None:
    provider = StubCatalogProvider(
        [
            ImageModelInfo("openai/gpt-test", "GPT Test", ("text", "image"), ("1K", "2K")),
            ImageModelInfo(
                "openai/gpt-test", "GPT Test (dup listing)", ("text", "image"), ("1K", "2K")
            ),
            ImageModelInfo("tiny-lab/tiny-1", "Tiny", ("text",), ("1K", "2K")),
            ImageModelInfo("google/edit-only", "Edit Only", ("image",), ("1K", "2K")),
            ImageModelInfo("google/no-2k", "No 2K", ("text",), ("1K",)),
        ]
    )
    client = _client(tmp_path, provider)
    # Disable price cap for this modality/resolution screening test (stub has no endpoints).
    client.patch("/api/roster/settings", json={"max_price_usd": None})

    result = client.post("/api/roster/refresh").json()
    assert result["proposals_created"] == 2
    proposals = client.get("/api/roster/proposals").json()
    candidates = [p for p in proposals if p["kind"] == "candidate"]
    assert {p["model_slug"] for p in candidates} == {"openai/gpt-test", "tiny-lab/tiny-1"}
    assert all(p["status"] == "pending" for p in candidates)

    again = client.post("/api/roster/refresh").json()
    assert again["proposals_created"] == 0  # deduped by known slug


def test_dismissed_candidate_is_not_reproposed(tmp_path: Path) -> None:
    provider = StubCatalogProvider(
        [ImageModelInfo(CHALLENGER, "GPT Test", ("text",), ("1K", "2K"))]
    )
    client = _client(tmp_path, provider)
    client.patch("/api/roster/settings", json={"max_price_usd": None})
    client.post("/api/roster/refresh")
    proposal = client.get("/api/roster/proposals").json()[0]

    dismissed = client.post(f"/api/roster/proposals/{proposal['id']}/dismiss")
    assert dismissed.status_code == 200
    assert dismissed.json()["status"] == "dismissed"
    assert client.post(f"/api/roster/proposals/{proposal['id']}/dismiss").status_code == 409
    assert client.post("/api/roster/refresh").json()["proposals_created"] == 0


def test_sync_auto_retires_vanished_slug(tmp_path: Path) -> None:
    # Catalog still lists m/b, but m/a has vanished from it.
    provider = StubCatalogProvider([ImageModelInfo("m/b", "B", ("text",))])
    client = _client(tmp_path, provider)
    _seed_generation(tmp_path, client, "m/a", "a")
    client.get("/api/roster")  # seeds the entry

    result = client.post("/api/roster/refresh").json()
    assert result["retired"] == ["m/a"]
    entries = {e["model_slug"]: e for e in client.get("/api/roster").json()["entries"]}
    assert entries["m/a"]["status"] == "retired"
    retire_logs = [
        p for p in client.get("/api/roster/proposals").json() if p["kind"] == "retire"
    ]
    assert len(retire_logs) == 1
    assert retire_logs[0]["status"] == "completed"


def _qualifying_flow(tmp_path: Path, challenger_wins: bool) -> dict:
    ENDPOINTS[CHALLENGER] = [EndpointInfo("pin-x", "Provider X", frozenset(), 0.05)]
    try:
        provider = StubCatalogProvider(
            [
                ImageModelInfo(CHALLENGER, "GPT Test", ("text",), ("1K", "2K")),
                ImageModelInfo("m/a", "A", ("text",), ("1K", "2K")),
                ImageModelInfo("m/b", "B", ("text",), ("1K", "2K")),
            ]
        )
        client = _client(tmp_path, provider)
        _seed_generation(tmp_path, client, "m/a", "a")
        _seed_generation(tmp_path, client, "m/b", "b")
        client.get("/api/roster")  # seed actives m/a (champion), m/b (median)
        # Raise max price filter so the 0.05 stub endpoint is suggested.
        client.patch("/api/roster/settings", json={"max_price_usd": 0.10})

        client.post("/api/roster/refresh")
        proposal = client.get("/api/roster/proposals").json()[0]

        # Approve without preview is a validation error; preview is required.
        assert (
            client.post(f"/api/roster/proposals/{proposal['id']}/approve").status_code == 422
        )
        preview = client.get(f"/api/roster/proposals/{proposal['id']}/preview").json()
        assert preview["champion_slug"] == "m/a"
        assert preview["median_slug"] == "m/b"
        assert preview["generations"] == 9
        assert preview["expected_votes"] == 6

        approved = client.post(f"/api/roster/proposals/{proposal['id']}/approve").json()
        run_ids = approved["payload"]["run_ids"]
        assert len(run_ids) == 3
        for run_id in run_ids:
            for _ in range(60):
                if client.get(f"/api/runs/{run_id}").json()["status"] == "completed":
                    break
                time.sleep(0.05)

        generations = {
            g["id"]: g["model_slug"] for g in client.get("/api/generations?limit=100").json()
        }
        pairs = client.get("/api/eval/pairs?limit=100").json()
        assert pairs, "qualifying pairs should be queued automatically"
        for pair in pairs:
            left_slug = generations[pair["left"]["generation_id"]]
            right_slug = generations[pair["right"]["generation_id"]]
            involved = {left_slug, right_slug}
            if CHALLENGER in involved:
                winner = CHALLENGER if challenger_wins else next(
                    s for s in involved if s != CHALLENGER
                )
            else:
                winner = "m/a"  # champion beats median
            vote = "A" if winner == left_slug else "B"
            resp = client.post(
                f"/api/eval/pairs/{pair['id']}/votes",
                json={"vote": vote, "reason_codes": [], "note": ""},
            )
            assert resp.status_code == 200

        roster = client.get("/api/roster").json()
        entries = {e["model_slug"]: e for e in roster["entries"]}
        proposals = client.get("/api/roster/proposals").json()
        candidate = next(p for p in proposals if p["id"] == proposal["id"])
        return {"entries": entries, "candidate": candidate, "proposals": proposals}
    finally:
        ENDPOINTS.pop(CHALLENGER, None)


def test_qualifying_pass_promotes_challenger(tmp_path: Path) -> None:
    result = _qualifying_flow(tmp_path, challenger_wins=True)
    assert result["entries"][CHALLENGER]["status"] == "active"
    assert result["candidate"]["status"] == "completed"
    assert result["candidate"]["payload"]["outcome"] == "promoted"
    promotions = [p for p in result["proposals"] if p["kind"] == "promotion"]
    assert len(promotions) == 1
    assert promotions[0]["payload"]["mode"] == "refill"  # league was below target


def test_qualifying_fail_archives_challenger(tmp_path: Path) -> None:
    result = _qualifying_flow(tmp_path, challenger_wins=False)
    assert result["entries"][CHALLENGER]["status"] == "archived"
    assert result["candidate"]["payload"]["outcome"] == "failed"


def test_roster_settings_and_filter_guardrails(tmp_path: Path, monkeypatch) -> None:
    import sys

    provider = StubCatalogProvider(
        [
            ImageModelInfo("openai/cheap-2k", "Cheap 2K", ("text",), ("1K", "2K")),
            ImageModelInfo("openai/pricy-2k", "Pricy 2K", ("text",), ("1K", "2K")),
            ImageModelInfo("openai/cheap-1k", "Cheap 1K", ("text",), ("1K",)),
            ImageModelInfo("minimax/token-2k", "Token 2K", ("text",), ("1K", "2K")),
        ]
    )
    conftest_mod = sys.modules[FakeImageProvider.__module__]
    monkeypatch.setitem(
        conftest_mod.ENDPOINTS,
        "openai/cheap-2k",
        [EndpointInfo("oai", "OpenAI", frozenset(), 0.02, 0.02, False)],
    )
    monkeypatch.setitem(
        conftest_mod.ENDPOINTS,
        "openai/pricy-2k",
        [EndpointInfo("oai", "OpenAI", frozenset(), 0.08, 0.08, False)],
    )
    monkeypatch.setitem(
        conftest_mod.ENDPOINTS,
        "openai/cheap-1k",
        [EndpointInfo("oai", "OpenAI", frozenset(), 0.01, 0.01, False)],
    )
    monkeypatch.setitem(
        conftest_mod.ENDPOINTS,
        "minimax/token-2k",
        [EndpointInfo("mm", "MiniMax", frozenset(), None, None, True)],
    )

    client = _client(tmp_path, provider)
    _seed_generation(tmp_path, client, "m/a", "a")
    _seed_generation(tmp_path, client, "m/b", "b")
    roster = client.get("/api/roster").json()
    assert roster["settings"] == {"target_size": 9, "require_2k": True, "max_price_usd": 0.03}

    # Cannot lower target_size below active count (2).
    assert client.patch("/api/roster/settings", json={"target_size": 1}).status_code == 422
    updated = client.patch("/api/roster/settings", json={"target_size": 10}).json()
    assert updated["target_size"] == 10
    assert client.get("/api/roster").json()["target_size"] == 10

    # Sync only suggests models matching default filters (2K + <= $0.03).
    sync = client.post("/api/roster/refresh").json()
    assert sync["proposals_created"] == 1
    proposals = client.get("/api/roster/proposals").json()
    candidates = [p for p in proposals if p["kind"] == "candidate"]
    assert [p["model_slug"] for p in candidates] == ["openai/cheap-2k"]

    # Browsing catalog shows all models with accurate match flags.
    catalog = {m["id"]: m for m in client.get("/api/roster/catalog").json()}
    assert catalog["openai/cheap-2k"]["matches_filter"] is True
    assert catalog["openai/pricy-2k"]["matches_filter"] is False
    assert catalog["openai/cheap-1k"]["matches_filter"] is False
    assert catalog["minimax/token-2k"]["matches_filter"] is False
    assert catalog["minimax/token-2k"]["is_token_billed"] is True

    # Query overrides inspect wider set without mutating saved filters.
    wide = {
        m["id"]: m
        for m in client.get("/api/roster/catalog?require_2k=false&uncapped=true").json()
    }
    assert all(m["matches_filter"] is True for m in wide.values())
    assert client.get("/api/roster").json()["settings"]["require_2k"] is True
    assert client.get("/api/roster").json()["settings"]["max_price_usd"] == 0.03


def test_concurrent_sync_catalog_does_not_duplicate_proposals(tmp_path: Path) -> None:
    import asyncio

    provider = StubCatalogProvider(
        [ImageModelInfo(CHALLENGER, "GPT Test", ("text",), ("1K", "2K"))]
    )
    client = _client(tmp_path, provider)
    client.patch("/api/roster/settings", json={"max_price_usd": None})
    service = client.app.state.roster_service

    async def run_both() -> None:
        await asyncio.gather(service.sync_catalog(), service.sync_catalog())

    asyncio.run(run_both())
    candidates = [
        p for p in client.get("/api/roster/proposals").json() if p["kind"] == "candidate"
    ]
    assert [p["model_slug"] for p in candidates] == [CHALLENGER]


def test_manual_retire_logs_and_allows_shrinking_seats(tmp_path: Path) -> None:
    provider = StubCatalogProvider(
        [
            ImageModelInfo("m/a", "A", ("text",), ("1K", "2K")),
            ImageModelInfo("m/b", "B", ("text",), ("1K", "2K")),
        ]
    )
    client = _client(tmp_path, provider)
    _seed_generation(tmp_path, client, "m/a", "a")
    _seed_generation(tmp_path, client, "m/b", "b")
    client.patch("/api/roster/settings", json={"target_size": 2, "max_price_usd": None})

    entries = {e["model_slug"]: e for e in client.get("/api/roster").json()["entries"]}
    assert client.patch("/api/roster/settings", json={"target_size": 1}).status_code == 422

    # Unknown entry returns 404.
    assert client.post("/api/roster/entries/missing/retire").status_code == 404

    # Retiring an active entry flips status, logs an event, and unlocks shrinking.
    entry_b = entries["m/b"]
    retired = client.post(f"/api/roster/entries/{entry_b['id']}/retire")
    assert retired.status_code == 200
    assert retired.json()["status"] == "retired"

    # Retiring again returns 409.
    assert client.post(f"/api/roster/entries/{entry_b['id']}/retire").status_code == 409

    # Shrinking target_size down to remaining active count now succeeds.
    shrunk = client.patch("/api/roster/settings", json={"target_size": 1})
    assert shrunk.status_code == 200
    assert shrunk.json()["target_size"] == 1

    # Audit log records manual retirement.
    retire_logs = [
        p for p in client.get("/api/roster/proposals").json() if p["kind"] == "retire"
    ]
    assert len(retire_logs) == 1
    assert retire_logs[0]["model_slug"] == "m/b"
    assert retire_logs[0]["status"] == "completed"
    assert retire_logs[0]["payload"]["reason"] == "manually retired"

    # Retired model is not re-proposed on catalog sync.
    assert client.post("/api/roster/refresh").json()["proposals_created"] == 0
