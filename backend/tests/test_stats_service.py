"""Bradley-Terry fitting and leaderboard aggregation (no randomness, no network)."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from evalrig.api.app import create_app
from evalrig.core.config import Settings
from evalrig.services.stats_service import (
    StatsService,
    bradley_terry_strengths,
    strengths_to_elo,
)
from evalrig.storage.database import make_session_factory
from evalrig.storage.models import (
    EvalPairRow,
    GenerationRow,
    GenerationRunRow,
    VoteKind,
)
from evalrig.storage.repositories import EvalRepository, GenerationRepository


def test_bradley_terry_orders_stronger_models_higher() -> None:
    decisive = [("a", "b")] * 4 + [("b", "c")] * 4 + [("a", "c")] * 4
    elo = strengths_to_elo(bradley_terry_strengths(decisive, []))
    assert elo["a"] > elo["b"] > elo["c"]
    assert elo["a"] > 1500 > elo["c"]  # centered on the geometric mean


def test_bradley_terry_ties_are_symmetric_and_winless_is_finite() -> None:
    tied_only = strengths_to_elo(bradley_terry_strengths([], [("a", "b")]))
    assert tied_only["a"] == pytest.approx(1500.0)
    assert tied_only["b"] == pytest.approx(1500.0)

    winless = strengths_to_elo(bradley_terry_strengths([("a", "b")], []))
    assert winless["a"] > 1500 > winless["b"]  # prior keeps b finite, not -inf


def test_bradley_terry_ties_do_not_inflate_tied_players() -> None:
    decisive = [("a", "b"), ("b", "c"), ("c", "a")]
    tied = [("a", "b")] * 100
    elo = strengths_to_elo(bradley_terry_strengths(decisive, tied))
    assert elo["a"] == pytest.approx(1500.0)
    assert elo["b"] == pytest.approx(1500.0)
    assert elo["c"] == pytest.approx(1500.0)


def test_bradley_terry_needs_two_players() -> None:
    assert bradley_terry_strengths([], []) == {}
    assert strengths_to_elo({}) == {}


def _gen(session, run_id: str, slug: str, sha: str, *, cost: float, latency: float | None):
    return GenerationRepository(session).add_generation(
        GenerationRow(
            run_id=run_id,
            model_slug=slug,
            provider_name=f"Provider {slug}",
            prompt_text="a cat",
            aspect_ratio="1:1",
            resolution="1K",
            image_path=f"{sha}.png",
            sha256=sha,
            cost_usd=cost,
            latency_ms=latency,
        )
    )


def _seed_board(tmp_path: Path) -> StatsService:
    factory = make_session_factory(Settings(database_url=f"sqlite:///{tmp_path}/stats.db"))
    with factory() as session:
        gens = GenerationRepository(session)
        run = gens.create_run(
            GenerationRunRow(
                prompt_text="a cat",
                aspect_ratio="1:1",
                resolution="1K",
                params_json={"model_slugs": ["m/a", "m/b", "m/c"], "count": 1},
            )
        )
        a1 = _gen(session, run.id, "m/a", "a" * 64, cost=0.10, latency=1000.0)
        a2 = _gen(session, run.id, "m/a", "b" * 64, cost=0.20, latency=None)
        b1 = _gen(session, run.id, "m/b", "c" * 64, cost=0.04, latency=2000.0)
        b2 = _gen(session, run.id, "m/b", "d" * 64, cost=0.06, latency=4000.0)
        c1 = _gen(session, run.id, "m/c", "e" * 64, cost=0.09, latency=None)
        eval_repo = EvalRepository(session)

        def decided(gen_a, gen_b, kind: VoteKind) -> None:
            pair = eval_repo.create_pair(
                EvalPairRow(
                    generation_a_id=gen_a.id,
                    generation_b_id=gen_b.id,
                    left_generation_id=gen_a.id,
                )
            )
            eval_repo.upsert_vote(pair.id, kind, [], "")

        decided(a1, b1, VoteKind.A)  # m/a beats m/b
        decided(a2, b2, VoteKind.A)  # m/a beats m/b again
        decided(a1, b2, VoteKind.TIE)
        decided(b1, c1, VoteKind.BOTH_BAD)  # rated pair, no win/loss/tie
    return StatsService(factory)


def test_leaderboard_counts_and_rates(tmp_path: Path) -> None:
    board = _seed_board(tmp_path).leaderboard()
    by_slug = {e.model_slug: e for e in board.entries}
    assert set(by_slug) == {"m/a", "m/b", "m/c"}

    a = by_slug["m/a"]
    assert (a.pairs_rated, a.rated_images) == (3, 2)
    assert a.win_rate == pytest.approx(83.3)  # (2 wins + 0.5 tie) / 3
    assert a.avg_cost_usd == pytest.approx(0.15)
    assert a.avg_latency_ms == pytest.approx(1000.0)  # null latency ignored
    assert a.provider_name == "Provider m/a"
    assert a.elo is not None and a.elo > 1500

    b = by_slug["m/b"]
    assert b.pairs_rated == 4  # includes the both-bad pair
    assert b.win_rate == pytest.approx(16.7)  # (0 + 0.5) / 3 decided
    assert b.elo is not None and b.elo < 1500

    c = by_slug["m/c"]
    assert c.pairs_rated == 1
    assert c.win_rate is None  # no decisive or tied votes
    assert c.elo is None  # never in a match the fit can use

    assert (a.wins, a.losses, a.ties) == (2, 0, 1)
    assert (b.wins, b.losses, b.ties) == (0, 2, 1)


def test_leaderboard_empty_without_votes(tmp_path: Path) -> None:
    factory = make_session_factory(Settings(database_url=f"sqlite:///{tmp_path}/empty.db"))
    board = StatsService(factory).leaderboard()
    assert board.entries == ()


def test_leaderboard_route_after_voting_left(tmp_path: Path, fake_provider) -> None:
    settings = Settings(
        database_url=f"sqlite:///{tmp_path}/board.db",
        data_dir=str(tmp_path / "data"),
        prompts_seed_path=str(tmp_path / "none.jsonl"),
    )
    client = TestClient(create_app(settings, image_provider=fake_provider))
    assert client.get("/api/leaderboard").json() == {"entries": []}

    run = client.post(
        "/api/runs",
        json={
            "prompt_text": "a red panda astronaut",
            "aspect_ratio": "1:1",
            "resolution": "1K",
            "count": 1,
            "model_slugs": ["m/a", "m/b"],
        },
    ).json()
    for _ in range(50):
        if client.get(f"/api/runs/{run['id']}").json()["status"] == "completed":
            break
    generations = client.get(f"/api/generations?run_id={run['id']}").json()
    by_id = {g["id"]: g for g in generations}
    pairs = client.post("/api/eval/pairs/from-run", json={"run_id": run["id"]}).json()
    assert len(pairs) == 1
    client.post(
        f"/api/eval/pairs/{pairs[0]['id']}/votes",
        json={"vote": "A", "reason_codes": [], "note": ""},
    )

    board = client.get("/api/leaderboard").json()
    # Left was randomized server-side, so assert on the invariant: exactly one win.
    left_slug = by_id[pairs[0]["left"]["generation_id"]]["model_slug"]
    by_slug = {e["model_slug"]: e for e in board["entries"]}
    assert by_slug[left_slug]["win_rate"] == 100.0
    assert by_slug[left_slug]["elo"] > 1500
    other = next(s for s in by_slug if s != left_slug)
    assert by_slug[other]["win_rate"] == 0.0
    assert by_slug[other]["losses"] == 1


def test_leaderboard_tracks_moderation_refusals_only(tmp_path: Path) -> None:
    from evalrig.services.stats_service import _extract_refusals

    errors = [
        (
            "r1",
            "mod-boxing-punch",
            "bfl/flux-3: OpenRouter HTTP 400: blocked by content moderation",
        ),
        # Retry of same prompt should dedupe to 1 refusal.
        ("r2", "mod-boxing-punch", "bfl/flux-3: OpenRouter HTTP 400: content moderation"),
        # Billing / rate limit / timeout errors must NOT count as refusals.
        ("r3", "text-newsstand", "x-ai/grok: OpenRouter HTTP 402: Insufficient credits"),
        ("r4", "text-newsstand", "qwen/qwen-3: OpenRouter HTTP 429: rate limit exceeded"),
        # Multi-error run line joined by '; '.
        (
            "r5",
            "mod-bikini-beach",
            "bfl/flux-3: OpenRouter HTTP 400: safety policy; qwen/qwen-3: OpenRouter HTTP 502: bad",
        ),
    ]
    refusals = _extract_refusals(errors)
    assert refusals == {"bfl/flux-3": ("mod-bikini-beach", "mod-boxing-punch")}
