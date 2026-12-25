"""Blind-eval pairs and votes.

A pair presents two generations of the same prompt/aspect from
different models, with the presented left side randomized at creation so
position cannot be learned. Votes arrive in presented terms ("A" = the
left image) and are stored against the canonical generation_a/b slots,
so statistics never need to re-derive what the rater saw.
"""

import random
from collections import defaultdict
from collections.abc import Callable
from dataclasses import dataclass
from itertools import combinations
from pathlib import Path

from sqlalchemy.orm import Session, sessionmaker

from evalrig.storage.models import EvalPairRow, GenerationRow, VoteKind
from evalrig.storage.repositories import EvalRepository, GenerationRepository

# Vote values as presented to the rater (mirrors the frontend Vote type).
PRESENTED_VOTES = ("A", "B", "tie", "both-bad")


class EvalError(Exception):
    """Base for eval failures the HTTP layer maps to status codes."""


class GenerationNotFoundError(EvalError):
    pass


class RunNotFoundError(EvalError):
    pass


class PairNotFoundError(EvalError):
    pass


class PairValidationError(EvalError):
    pass


class VoteLockedError(EvalError):
    pass


@dataclass(frozen=True)
class EvalSideRecord:
    generation_id: str
    image_filename: str
    width: int | None
    height: int | None
    resolution: str | None
    run_id: str
    # Identity fields stay empty until a vote reveals them (blind contract).
    model_slug: str = ""
    provider_name: str | None = None
    cost_usd: float = 0.0


@dataclass(frozen=True)
class EvalPairRecord:
    id: str
    prompt_text: str
    aspect_ratio: str
    left: EvalSideRecord
    right: EvalSideRecord


@dataclass(frozen=True)
class VoteRecord:
    pair_id: str
    vote: str
    reason_codes: list[str]
    note: str
    left: EvalSideRecord
    right: EvalSideRecord


def _side(row: GenerationRow, *, revealed: bool) -> EvalSideRecord:
    return EvalSideRecord(
        generation_id=row.id,
        image_filename=Path(row.image_path).name,
        width=row.width,
        height=row.height,
        resolution=row.resolution,
        run_id=row.run_id,
        model_slug=row.model_slug if revealed else "",
        provider_name=row.provider_name if revealed else None,
        cost_usd=row.cost_usd if revealed else 0.0,
    )


def interleave_pairs(
    records: list[EvalPairRecord], rng: random.Random | None = None
) -> list[EvalPairRecord]:
    """Round-robin interleave pairs across prompts with shuffled matchups.

    Avoids back-to-back repeats of the same prompt (including across round
    boundaries when more than one prompt remains) and prefers not reusing
    a generation_id immediately from the previous pair.
    """
    if len(records) <= 1:
        return list(records)
    chooser = rng or random.Random()
    buckets: dict[str, list[EvalPairRecord]] = defaultdict(list)
    for record in records:
        buckets[record.prompt_text].append(record)
    for bucket in buckets.values():
        chooser.shuffle(bucket)

    ordered: list[EvalPairRecord] = []
    last_prompt: str | None = None
    last_gen_ids: set[str] = set()

    while buckets:
        prompts = list(buckets.keys())
        chooser.shuffle(prompts)
        if len(prompts) > 1 and prompts[0] == last_prompt:
            prompts[0], prompts[1] = prompts[1], prompts[0]

        for prompt in prompts:
            bucket = buckets.get(prompt)
            if not bucket:
                continue
            pick_idx = next(
                (
                    i
                    for i, candidate in enumerate(bucket)
                    if candidate.left.generation_id not in last_gen_ids
                    and candidate.right.generation_id not in last_gen_ids
                ),
                0,
            )
            chosen = bucket.pop(pick_idx)
            ordered.append(chosen)
            last_prompt = prompt
            last_gen_ids = {chosen.left.generation_id, chosen.right.generation_id}
            if not bucket:
                del buckets[prompt]
    return ordered


class EvalService:
    def __init__(
        self,
        session_factory: sessionmaker,
        left_picker: Callable[[str, str], str] | None = None,
        rng: random.Random | None = None,
    ) -> None:
        self._session_factory = session_factory
        self._left_picker = left_picker or (lambda a, b: random.choice((a, b)))
        self._rng = rng

    def _pair_record(
        self, session: Session, pair: EvalPairRow, *, revealed: bool
    ) -> EvalPairRecord:
        repo = GenerationRepository(session)
        left_row = repo.get_generation(pair.left_generation_id)
        right_id = (
            pair.generation_b_id
            if pair.left_generation_id == pair.generation_a_id
            else pair.generation_a_id
        )
        right_row = repo.get_generation(right_id)
        if left_row is None or right_row is None:
            raise PairValidationError("pair references a missing generation")
        return EvalPairRecord(
            id=pair.id,
            prompt_text=left_row.prompt_text,
            aspect_ratio=left_row.aspect_ratio or "",
            left=_side(left_row, revealed=revealed),
            right=_side(right_row, revealed=revealed),
        )

    def create_pair(self, generation_a_id: str, generation_b_id: str) -> EvalPairRecord:
        if generation_a_id == generation_b_id:
            raise PairValidationError("a pair needs two different generations")
        with self._session_factory() as session:
            repo = GenerationRepository(session)
            gen_a = repo.get_generation(generation_a_id)
            if gen_a is None:
                raise GenerationNotFoundError(f"generation not found: {generation_a_id}")
            gen_b = repo.get_generation(generation_b_id)
            if gen_b is None:
                raise GenerationNotFoundError(f"generation not found: {generation_b_id}")
            problems = []
            if gen_a.model_slug == gen_b.model_slug:
                problems.append("both generations are from the same model")
            if gen_a.prompt_text != gen_b.prompt_text:
                problems.append("generations have different prompts")
            if gen_a.aspect_ratio != gen_b.aspect_ratio:
                problems.append("generations have different aspect ratios")
            if problems:
                raise PairValidationError("; ".join(problems))

            eval_repo = EvalRepository(session)
            existing = eval_repo.find_pair(generation_a_id, generation_b_id)
            if existing is not None:
                return self._pair_record(session, existing, revealed=False)
            pair = eval_repo.create_pair(
                EvalPairRow(
                    generation_a_id=generation_a_id,
                    generation_b_id=generation_b_id,
                    left_generation_id=self._left_picker(generation_a_id, generation_b_id),
                )
            )
            return self._pair_record(session, pair, revealed=False)

    def create_pairs_for_run(self, run_id: str) -> list[EvalPairRecord]:
        """Create every cross-model pair in a run; return only the open ones.

        Existing pairs are reused, not duplicated, and pairs that already
        carry a vote are excluded so callers can treat the result as the
        next batch to rate.
        """
        with self._session_factory() as session:
            repo = GenerationRepository(session)
            if repo.get_run(run_id) is None:
                raise RunNotFoundError(f"run not found: {run_id}")
            generations = sorted(
                repo.list_generations(run_id=run_id, limit=1000),
                key=lambda g: (g.model_slug, g.id),
            )
        records = []
        for gen_a, gen_b in combinations(generations, 2):
            if gen_a.model_slug == gen_b.model_slug:
                continue
            records.append(self.create_pair(gen_a.id, gen_b.id))
        with self._session_factory() as session:
            open_ids = {p.id for p in EvalRepository(session).list_open_pairs(limit=100000)}
        return [r for r in records if r.id in open_ids]

    def list_open_pairs(self, limit: int = 100) -> list[EvalPairRecord]:
        with self._session_factory() as session:
            # Fetch a wide pool before slicing so every prompt enters the rotation.
            pairs = EvalRepository(session).list_open_pairs(limit=max(limit, 1000))
            records = [self._pair_record(session, p, revealed=False) for p in pairs]
        return interleave_pairs(records, rng=self._rng)[:limit]

    def record_vote(
        self, pair_id: str, presented_vote: str, reason_codes: list[str], note: str
    ) -> VoteRecord:
        if presented_vote not in PRESENTED_VOTES:
            raise PairValidationError(f"unknown vote: {presented_vote}")
        with self._session_factory() as session:
            eval_repo = EvalRepository(session)
            pair = eval_repo.get_pair(pair_id)
            if pair is None:
                raise PairNotFoundError(f"pair not found: {pair_id}")
            if pair.vote is not None:
                raise VoteLockedError(
                    "vote is locked once revealed; void the pair to discard a misclick"
                )
            if presented_vote == "tie":
                kind = VoteKind.TIE
            elif presented_vote == "both-bad":
                kind = VoteKind.BOTH_BAD
            else:
                chosen_id = pair.left_generation_id
                if presented_vote == "B":
                    chosen_id = (
                        pair.generation_b_id
                        if pair.left_generation_id == pair.generation_a_id
                        else pair.generation_a_id
                    )
                kind = VoteKind.A if chosen_id == pair.generation_a_id else VoteKind.B
            eval_repo.upsert_vote(pair_id, kind, list(reason_codes), note)
            pair_repo = GenerationRepository(session)
            left_row = pair_repo.get_generation(pair.left_generation_id)
            right_id = (
                pair.generation_b_id
                if pair.left_generation_id == pair.generation_a_id
                else pair.generation_a_id
            )
            right_row = pair_repo.get_generation(right_id)
            if left_row is None or right_row is None:
                raise PairValidationError("pair references a missing generation")
            return VoteRecord(
                pair_id=pair_id,
                vote=presented_vote,
                reason_codes=list(reason_codes),
                note=note,
                left=_side(left_row, revealed=True),
                right=_side(right_row, revealed=True),
            )

    def delete_vote(self, pair_id: str) -> None:
        with self._session_factory() as session:
            eval_repo = EvalRepository(session)
            if eval_repo.get_pair(pair_id) is None:
                raise PairNotFoundError(f"pair not found: {pair_id}")
            eval_repo.delete_vote(pair_id)

    def void_pair(self, pair_id: str) -> None:
        """Permanently void a pair so it never returns to eval or affects stats."""
        with self._session_factory() as session:
            eval_repo = EvalRepository(session)
            if eval_repo.get_pair(pair_id) is None:
                raise PairNotFoundError(f"pair not found: {pair_id}")
            eval_repo.upsert_vote(pair_id, VoteKind.VOID, [], "")
