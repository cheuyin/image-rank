"""Eval service: blind pair construction, presented-vote translation."""

from pathlib import Path

import pytest

from evalrig.core.config import Settings
from evalrig.services.eval_service import (
    EvalService,
    GenerationNotFoundError,
    PairNotFoundError,
    PairValidationError,
    RunNotFoundError,
)
from evalrig.storage.database import make_session_factory
from evalrig.storage.models import Category, GenerationRow, GenerationRunRow, VoteKind
from evalrig.storage.repositories import EvalRepository, GenerationRepository


def _seed(tmp_path: Path):
    """One run with m/a and m/b generations of the same prompt; left is always gen_b."""
    factory = make_session_factory(Settings(database_url=f"sqlite:///{tmp_path}/eval.db"))
    with factory() as session:
        gens = GenerationRepository(session)
        run = gens.create_run(
            GenerationRunRow(
                prompt_text="a cat",
                category=Category.PORTRAITS,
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
                category=Category.PORTRAITS,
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
                category=Category.PORTRAITS,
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
                category=Category.PORTRAITS,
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
                category=Category.PORTRAITS,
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

    service.record_vote(pair.id, "B", [], "")
    with factory() as session:
        assert [v.vote for v in EvalRepository(session).list_votes()] == [VoteKind.A]

    with pytest.raises(PairValidationError):
        service.record_vote(pair.id, "C", [], "")
    with pytest.raises(PairNotFoundError):
        service.record_vote("missing", "A", [], "")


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
                category=Category.PORTRAITS,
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
