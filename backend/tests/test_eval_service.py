"""Eval service: blind pair construction, presented-vote translation."""

import random
from pathlib import Path

import pytest

from evalrig.core.config import Settings
from evalrig.services.eval_service import (
    EvalPairRecord,
    EvalService,
    EvalSideRecord,
    GenerationNotFoundError,
    PairNotFoundError,
    PairValidationError,
    RunNotFoundError,
    VoteLockedError,
    interleave_pairs,
    select_balanced_pairs,
)
from evalrig.storage.database import make_session_factory
from evalrig.storage.models import GenerationRow, GenerationRunRow, PromptRow, VoteKind
from evalrig.storage.repositories import EvalRepository, GenerationRepository, PromptRepository


def _seed(tmp_path: Path):
    """One run with m/a and m/b generations of the same prompt; left is always gen_b."""
    factory = make_session_factory(Settings(database_url=f"sqlite:///{tmp_path}/eval.db"))
    with factory() as session:
        gens = GenerationRepository(session)
        run = gens.create_run(
            GenerationRunRow(
                prompt_text="a cat",
                aspect_ratio="1:1",
                resolution="1K",
                params_json={"model_slugs": ["m/a", "m/b"], "count": 1},
            )
        )
        gen_a = gens.add_generation(
            GenerationRow(
                run_id=run.id,
                model_slug="m/a",
                prompt_text="a cat",
                aspect_ratio="1:1",
                resolution="1K",
                width=1024,
                height=1024,
                image_path="a.png",
                sha256="a" * 64,
                cost_usd=0.05,
                provider_name="Provider A",
            )
        )
        gen_b = gens.add_generation(
            GenerationRow(
                run_id=run.id,
                model_slug="m/b",
                prompt_text="a cat",
                aspect_ratio="1:1",
                resolution="1K",
                width=1024,
                height=1024,
                image_path="b.png",
                sha256="b" * 64,
                cost_usd=0.04,
                provider_name="Provider B",
            )
        )
    service = EvalService(factory, left_picker=lambda a, b: b)
    return factory, service, run, gen_a, gen_b


def test_create_pair_is_blind_and_dedupes(tmp_path: Path) -> None:
    _, service, _run, gen_a, gen_b = _seed(tmp_path)
    pair = service.create_pair(gen_a.id, gen_b.id)
    assert pair.left.generation_id == gen_b.id  # deterministic picker
    assert pair.right.generation_id == gen_a.id
    assert pair.left.model_slug == ""  # blind until a vote reveals identity
    assert pair.left.provider_name is None
    again = service.create_pair(gen_b.id, gen_a.id)  # reversed slots: same pair
    assert again.id == pair.id


def test_create_pair_rejects_unfair_or_missing_generations(tmp_path: Path) -> None:
    factory, service, run, gen_a, gen_b = _seed(tmp_path)
    with factory() as session:
        gens = GenerationRepository(session)
        gen_a2 = gens.add_generation(
            GenerationRow(
                run_id=run.id,
                model_slug="m/a",
                prompt_text="a cat",
                aspect_ratio="1:1",
                resolution="1K",
                image_path="a2.png",
                sha256="c" * 64,
            )
        )
        gen_other_prompt = gens.add_generation(
            GenerationRow(
                run_id=run.id,
                model_slug="m/b",
                prompt_text="a dog",
                aspect_ratio="1:1",
                resolution="1K",
                image_path="d.png",
                sha256="d" * 64,
            )
        )
    with pytest.raises(PairValidationError, match="same model"):
        service.create_pair(gen_a.id, gen_a2.id)
    with pytest.raises(PairValidationError, match="different prompts"):
        service.create_pair(gen_a.id, gen_other_prompt.id)
    with pytest.raises(GenerationNotFoundError):
        service.create_pair(gen_a.id, gen_b.id + "x")
    with pytest.raises(PairValidationError):
        service.create_pair(gen_a.id, gen_a.id)


def test_presented_votes_translate_to_canonical_slots(tmp_path: Path) -> None:
    factory, service, _run, gen_a, gen_b = _seed(tmp_path)
    pair = service.create_pair(gen_a.id, gen_b.id)  # left is gen_b (m/b)

    voted = service.record_vote(pair.id, "A", ["adherence"], "left was better")
    assert voted.left.model_slug == "m/b"  # revealed after voting
    assert voted.right.model_slug == "m/a"
    assert voted.vote == "A"
    with factory() as session:
        votes = EvalRepository(session).list_votes()
        assert [v.vote for v in votes] == [VoteKind.B]  # left is canonical slot b
        assert votes[0].reason_codes == ["adherence"]

    with pytest.raises(VoteLockedError):
        service.record_vote(pair.id, "B", [], "")

    with pytest.raises(PairValidationError):
        service.record_vote(pair.id, "C", [], "")
    with pytest.raises(PairNotFoundError):
        service.record_vote("missing", "A", [], "")


def test_void_pair_removes_from_queue_and_leaderboard(tmp_path: Path) -> None:
    from evalrig.services.stats_service import StatsService

    factory, service, run, gen_a, gen_b = _seed(tmp_path)
    pair = service.create_pair(gen_a.id, gen_b.id)
    service.record_vote(pair.id, "A", [], "")
    service.void_pair(pair.id)
    assert service.list_open_pairs() == []
    assert service.create_pairs_for_run(run.id) == []
    assert StatsService(factory).leaderboard().entries == ()
    with pytest.raises(PairNotFoundError):
        service.void_pair("missing")


def test_delete_vote_reopens_pair(tmp_path: Path) -> None:
    factory, service, _run, gen_a, gen_b = _seed(tmp_path)
    pair = service.create_pair(gen_a.id, gen_b.id)
    service.record_vote(pair.id, "tie", [], "")
    with factory() as session:
        assert EvalRepository(session).list_open_pairs() == []
    service.delete_vote(pair.id)
    with factory() as session:
        assert [p.id for p in EvalRepository(session).list_open_pairs()] == [pair.id]
    with pytest.raises(PairNotFoundError):
        service.delete_vote("missing")


def test_create_pairs_for_run_only_crosses_models(tmp_path: Path) -> None:
    factory, service, run, gen_a, gen_b = _seed(tmp_path)
    with factory() as session:
        GenerationRepository(session).add_generation(
            GenerationRow(
                run_id=run.id,
                model_slug="m/b",
                prompt_text="a cat",
                aspect_ratio="1:1",
                resolution="1K",
                image_path="b2.png",
                sha256="e" * 64,
            )
        )
    pairs = service.create_pairs_for_run(run.id)
    assert len(pairs) == 2  # m/a x m/b twice; the m/b-m/b combo is skipped
    assert {p.id for p in service.create_pairs_for_run(run.id)} == {p.id for p in pairs}

    service.record_vote(pairs[0].id, "A", [], "")
    remaining = service.create_pairs_for_run(run.id)
    assert [p.id for p in remaining] == [pairs[1].id]  # voted pairs are not re-served

    with pytest.raises(RunNotFoundError):
        service.create_pairs_for_run("missing-run")


def test_interleave_pairs_rotates_prompts_without_adjacent_repeats() -> None:
    def make_pair(pid: str, prompt: str, left_id: str, right_id: str) -> EvalPairRecord:
        return EvalPairRecord(
            id=pid,
            prompt_text=prompt,
            aspect_ratio="4:3",
            left=EvalSideRecord(left_id, f"{left_id}.png", 100, 100, "1K", "r"),
            right=EvalSideRecord(right_id, f"{right_id}.png", 100, 100, "1K", "r"),
        )

    pairs = [
        make_pair(f"{prompt}-{i}", prompt, f"{prompt}-g{i}a", f"{prompt}-g{i}b")
        for prompt in ("p1", "p2", "p3", "p4")
        for i in range(4)
    ]
    ordered = interleave_pairs(pairs, rng=random.Random(42))
    assert len(ordered) == len(pairs)
    assert {p.id for p in ordered} == {p.id for p in pairs}
    for prev, curr in zip(ordered, ordered[1:], strict=False):
        assert prev.prompt_text != curr.prompt_text
    # First round contains every prompt exactly once.
    assert {p.prompt_text for p in ordered[:4]} == {"p1", "p2", "p3", "p4"}


def test_list_open_pairs_interleaves_across_prompts(tmp_path: Path) -> None:
    factory, service, run, _gen_a, _gen_b = _seed(tmp_path)
    with factory() as session:
        gens = GenerationRepository(session)
        for idx in range(3):
            prompt = f"prompt {idx}"
            ga = gens.add_generation(
                GenerationRow(
                    run_id=run.id,
                    model_slug="m/a",
                    prompt_text=prompt,
                    aspect_ratio="1:1",
                    resolution="1K",
                    image_path=f"{idx}a.png",
                    sha256=f"{idx}" + "a" * 63,
                )
            )
            gb = gens.add_generation(
                GenerationRow(
                    run_id=run.id,
                    model_slug="m/b",
                    prompt_text=prompt,
                    aspect_ratio="1:1",
                    resolution="1K",
                    image_path=f"{idx}b.png",
                    sha256=f"{idx}" + "b" * 63,
                )
            )
            service.create_pair(ga.id, gb.id)

    open_pairs = service.list_open_pairs(limit=10)
    assert len(open_pairs) == 3
    assert len({p.prompt_text for p in open_pairs}) == 3


def test_select_balanced_pairs_balances_nine_models_across_eighteen_prompts() -> None:
    from collections import Counter

    models = [f"m/{i}" for i in range(9)]
    global_counts: Counter[tuple[str, str]] = Counter()
    rng = random.Random(42)

    for prompt_idx in range(18):
        gens = [(f"p{prompt_idx}-{m}", m) for m in models]
        edges = select_balanced_pairs(
            gens, max_per_generation=2, global_counts=global_counts, rng=rng
        )
        assert len(edges) == 9
        deg: Counter[str] = Counter()
        for a, b in edges:
            deg[a] += 1
            deg[b] += 1
            ma, mb = a.split("-", 1)[1], b.split("-", 1)[1]
            key = (ma, mb) if ma <= mb else (mb, ma)
            global_counts[key] += 1
        assert all(count == 2 for count in deg.values())

    assert len(global_counts) == 36
    assert min(global_counts.values()) == 4
    assert max(global_counts.values()) == 5


def test_create_pairs_for_run_caps_degree_and_is_idempotent(tmp_path: Path) -> None:
    from collections import Counter

    factory = make_session_factory(Settings(database_url=f"sqlite:///{tmp_path}/capped.db"))
    with factory() as session:
        gens = GenerationRepository(session)
        models = [f"m/{i}" for i in range(9)]
        run = gens.create_run(
            GenerationRunRow(
                prompt_text="nine models",
                aspect_ratio="4:3",
                resolution="2K",
                params_json={"model_slugs": models, "count": 1},
            )
        )
        for idx, slug in enumerate(models):
            gens.add_generation(
                GenerationRow(
                    run_id=run.id,
                    model_slug=slug,
                    prompt_text="nine models",
                    aspect_ratio="4:3",
                    resolution="2K",
                    image_path=f"{idx}.png",
                    sha256=f"{idx:064x}",
                )
            )

    service = EvalService(
        factory,
        left_picker=lambda a, b: a,
        rng=random.Random(7),
        max_pairs_per_generation=2,
    )
    first = service.create_pairs_for_run(run.id)
    assert len(first) == 9
    deg: Counter[str] = Counter()
    for pair in first:
        deg[pair.left.generation_id] += 1
        deg[pair.right.generation_id] += 1
    assert len(deg) == 9
    assert all(count == 2 for count in deg.values())

    # Second call reuses the exact same 9 pairs without adding new ones.
    second = service.create_pairs_for_run(run.id)
    assert {p.id for p in second} == {p.id for p in first}


def test_pair_includes_prompt_tag_when_linked_to_prompt(tmp_path: Path) -> None:
    factory, service, _run, gen_a, gen_b = _seed(tmp_path)
    # Ad-hoc run without prompt_id has no tag.
    assert service.create_pair(gen_a.id, gen_b.id).prompt_tag is None

    with factory() as session:
        PromptRepository(session).add(
            PromptRow(id="text-sign", label="Text sign", tag="Text", prompt="read SN: Q7X")
        )
        gens = GenerationRepository(session)
        tagged_run = gens.create_run(
            GenerationRunRow(
                prompt_id="text-sign",
                prompt_text="read SN: Q7X",
                aspect_ratio="4:3",
                resolution="2K",
                params_json={"model_slugs": ["m/a", "m/b"], "count": 1},
            )
        )
        tagged_a = gens.add_generation(
            GenerationRow(
                run_id=tagged_run.id,
                model_slug="m/a",
                prompt_text="read SN: Q7X",
                aspect_ratio="4:3",
                resolution="2K",
                image_path="ta.png",
                sha256="1" * 64,
            )
        )
        tagged_b = gens.add_generation(
            GenerationRow(
                run_id=tagged_run.id,
                model_slug="m/b",
                prompt_text="read SN: Q7X",
                aspect_ratio="4:3",
                resolution="2K",
                image_path="tb.png",
                sha256="2" * 64,
            )
        )

    pair = service.create_pair(tagged_a.id, tagged_b.id)
    assert pair.prompt_tag == "Text"
    open_by_id = {p.id: p for p in service.list_open_pairs()}
    assert open_by_id[pair.id].prompt_tag == "Text"
