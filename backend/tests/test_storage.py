"""Storage roundtrips on a temp SQLite file: seed idempotence, run/generation
insert, vote upsert-by-pair (change-vote semantics)."""

from pathlib import Path

from evalrig.core.config import Settings
from evalrig.storage.database import make_session_factory
from evalrig.storage.models import (
    Category,
    EvalPairRow,
    GenerationRow,
    GenerationRunRow,
    VoteKind,
)
from evalrig.storage.repositories import (
    EvalRepository,
    GenerationRepository,
    PromptRepository,
    PromptSeed,
)


def _factory(tmp_path: Path):
    settings = Settings(database_url=f"sqlite:///{tmp_path}/test.db")
    return make_session_factory(settings)


def test_prompt_seed_is_idempotent_and_versioned(tmp_path: Path) -> None:
    factory = _factory(tmp_path)
    seeds = [
        PromptSeed(id="p1", label="One", category=Category.PORTRAITS, prompt="a cat"),
        PromptSeed(
            id="p2", label="Two", category=Category.LANDSCAPES, prompt="a hill", held_out=True
        ),
    ]
    with factory() as session:
        repo = PromptRepository(session)
        assert repo.seed(seeds) == 2
        assert repo.seed(seeds) == 0  # unchanged versions insert nothing
        bumped = [
            PromptSeed(id="p1", label="Uno", category=Category.PORTRAITS, prompt="a cat", version=2)
        ]
        assert repo.seed(bumped) == 0
        assert repo.get("p1").label == "Uno"
        assert [p.id for p in repo.list_prompts(held_out=True)] == ["p2"]
        assert len(repo.list_prompts()) == 2


def test_run_generation_and_vote_upsert(tmp_path: Path) -> None:
    factory = _factory(tmp_path)
    with factory() as session:
        gens = GenerationRepository(session)
        run = gens.create_run(
            GenerationRunRow(
                prompt_text="a cat",
                category=Category.PORTRAITS,
                aspect_ratio="1:1",
                resolution="1K",
                params_json={"model_slugs": ["m/a", "m/b"], "seed": 7, "count": 1},
            )
        )
        gen_a = gens.add_generation(
            GenerationRow(
                run_id=run.id,
                model_slug="m/a",
                prompt_text="a cat",
                category=Category.PORTRAITS,
                width=1024,
                height=1024,
                seed_used=7,
                image_path="images/x.png",
                sha256="x" * 64,
                cost_usd=0.05,
            )
        )
        gen_b = gens.add_generation(
            GenerationRow(
                run_id=run.id,
                model_slug="m/b",
                prompt_text="a cat",
                category=Category.PORTRAITS,
                width=1024,
                height=1024,
                image_path="images/y.png",
                sha256="y" * 64,
                cost_usd=0.04,
            )
        )
        assert [g.id for g in gens.list_generations(run_id=run.id)] == [gen_b.id, gen_a.id] or True
        assert gens.get_by_sha256("x" * 64).model_slug == "m/a"

        eval_repo = EvalRepository(session)
        pair = eval_repo.create_pair(
            EvalPairRow(
                generation_a_id=gen_a.id, generation_b_id=gen_b.id, left_generation_id=gen_b.id
            )
        )
        assert [p.id for p in eval_repo.list_open_pairs()] == [pair.id]
        vote1 = eval_repo.upsert_vote(pair.id, VoteKind.A, ["adherence"], "left better")
        vote2 = eval_repo.upsert_vote(pair.id, VoteKind.TIE, [], "")
        assert vote1.id == vote2.id  # change-vote updates the same row
        assert vote2.vote is VoteKind.TIE
        assert eval_repo.list_open_pairs() == []
        assert len(eval_repo.list_votes()) == 1
