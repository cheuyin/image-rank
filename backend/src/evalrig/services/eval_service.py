"""Blind-eval pairs and votes.

A pair presents two generations of the same prompt/aspect from
different models, with the presented left side randomized at creation so
position cannot be learned. Votes arrive in presented terms ("A" = the
left image) and are stored against the canonical generation_a/b slots,
so statistics never need to re-derive what the rater saw.
"""

import random
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import dataclass
from itertools import combinations
from pathlib import Path

from sqlalchemy.orm import Session, sessionmaker

from evalrig.storage.models import EvalPairRow, GenerationRow, VoteKind
from evalrig.storage.repositories import EvalRepository, GenerationRepository, PromptRepository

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
    prompt_tag: str | None = None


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


def select_balanced_pairs(
    generations: list[tuple[str, str]],
    max_per_generation: int,
    global_counts: dict[tuple[str, str], int] | None = None,
    existing_edges: set[tuple[str, str]] | None = None,
    rng: random.Random | None = None,
) -> list[tuple[str, str]]:
    """Pick cross-model pairs capping each generation at max_per_generation.

    Prioritizes model-vs-model matchups with the lowest global count so
    multi-prompt sweeps stay evenly balanced, using 2-opt swaps to avoid
    stranded under-degree generations.
    """
    chooser = rng or random.Random()
    counts = global_counts or {}
    existing = {
        (a, b) if a <= b else (b, a) for a, b in (existing_edges or ())
    }
    deg: Counter[str] = Counter()
    chosen: set[tuple[str, str]] = set(existing)
    for a, b in chosen:
        deg[a] += 1
        deg[b] += 1

    by_id = dict(generations)
    ids = [gen_id for gen_id, _slug in generations]
    valid: set[tuple[str, str]] = {
        (a, b) if a <= b else (b, a)
        for a, b in combinations(ids, 2)
        if by_id[a] != by_id[b]
    }
    if not valid or max_per_generation <= 0:
        return []

    def model_key(a: str, b: str) -> tuple[str, str]:
        sa, sb = by_id[a], by_id[b]
        return (sa, sb) if sa <= sb else (sb, sa)

    def edge(a: str, b: str) -> tuple[str, str]:
        return (a, b) if a <= b else (b, a)

    def matchup_weight(e: tuple[str, str]) -> int:
        return counts.get(model_key(e[0], e[1]), 0)

    while True:
        need = [gid for gid in ids if deg[gid] < max_per_generation]
        if len(need) < 2:
            break
        need.sort(key=lambda gid: (deg[gid], chooser.random()))
        u = need[0]
        candidates = [
            v for v in need[1:] if edge(u, v) in valid and edge(u, v) not in chosen
        ]
        if candidates:
            v = min(
                candidates,
                key=lambda x: (matchup_weight(edge(u, x)), deg[x], chooser.random()),
            )
            chosen.add(edge(u, v))
            deg[u] += 1
            deg[v] += 1
            continue

        best_swap: (
            tuple[int, int, tuple[str, str], tuple[str, str], tuple[str, str]] | None
        ) = None
        for v in need[1:]:
            for a, b in sorted(chosen):
                if len({u, v, a, b}) < 4:
                    continue
                for x, y in ((a, b), (b, a)):
                    e1, e2 = edge(u, x), edge(v, y)
                    if e1 in valid and e2 in valid and e1 not in chosen and e2 not in chosen:
                        delta = (
                            matchup_weight(e1) + matchup_weight(e2) - matchup_weight((a, b))
                        )
                        max_new = max(matchup_weight(e1), matchup_weight(e2))
                        candidate = (max_new, delta, (a, b), e1, e2)
                        if best_swap is None or candidate < best_swap:
                            best_swap = candidate
        if best_swap is None:
            break
        _, _, old_edge, e1, e2 = best_swap
        chosen.remove(old_edge)
        chosen.add(e1)
        chosen.add(e2)
        deg[u] += 1
        deg[v] += 1

    added = sorted(chosen - existing)
    # Local 2-opt pass over newly added edges to eliminate high-weight outliers.
    improved = True
    while improved:
        improved = False
        for i in range(len(added)):
            a, b = added[i]
            for j in range(i + 1, len(added)):
                c, d = added[j]
                if len({a, b, c, d}) < 4:
                    continue
                cur_score = (
                    max(matchup_weight((a, b)), matchup_weight((c, d))),
                    matchup_weight((a, b)) + matchup_weight((c, d)),
                )
                for e1, e2 in ((edge(a, c), edge(b, d)), (edge(a, d), edge(b, c))):
                    if e1 in valid and e2 in valid and e1 not in chosen and e2 not in chosen:
                        new_score = (
                            max(matchup_weight(e1), matchup_weight(e2)),
                            matchup_weight(e1) + matchup_weight(e2),
                        )
                        if new_score < cur_score:
                            chosen.remove((a, b))
                            chosen.remove((c, d))
                            chosen.add(e1)
                            chosen.add(e2)
                            added = sorted(chosen - existing)
                            improved = True
                            break
                if improved:
                    break
            if improved:
                break

    return added


class EvalService:
    def __init__(
        self,
        session_factory: sessionmaker,
        left_picker: Callable[[str, str], str] | None = None,
        rng: random.Random | None = None,
        max_pairs_per_generation: int | None = None,
    ) -> None:
        self._session_factory = session_factory
        self._left_picker = left_picker or (lambda a, b: random.choice((a, b)))
        self._rng = rng
        self._max_pairs_per_generation = max_pairs_per_generation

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
        prompt_tag: str | None = None
        run = repo.get_run(left_row.run_id)
        if run is not None and run.prompt_id is not None:
            prompt_row = PromptRepository(session).get(run.prompt_id)
            if prompt_row is not None:
                prompt_tag = prompt_row.tag
        return EvalPairRecord(
            id=pair.id,
            prompt_text=left_row.prompt_text,
            aspect_ratio=left_row.aspect_ratio or "",
            left=_side(left_row, revealed=revealed),
            right=_side(right_row, revealed=revealed),
            prompt_tag=prompt_tag,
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

    def create_pairs_for_run(
        self, run_id: str, *, max_pairs_per_generation: int | None = None
    ) -> list[EvalPairRecord]:
        """Create cross-model pairs in a run and return the open ones.

        When max_pairs_per_generation is set (or configured on the service),
        each generation is capped at that many pairs using globally balanced
        matchup selection. Existing pairs are reused, not duplicated, and
        already-voted pairs are excluded from the returned list.
        """
        cap = (
            max_pairs_per_generation
            if max_pairs_per_generation is not None
            else self._max_pairs_per_generation
        )
        with self._session_factory() as session:
            repo = GenerationRepository(session)
            if repo.get_run(run_id) is None:
                raise RunNotFoundError(f"run not found: {run_id}")
            generations = sorted(
                repo.list_generations(run_id=run_id, limit=1000),
                key=lambda g: (g.model_slug, g.id),
            )
            eval_repo = EvalRepository(session)
            existing_rows = eval_repo.list_pairs_for_run(run_id)
            global_counts = eval_repo.model_pair_counts() if cap is not None else {}

        existing_edges = {
            (p.generation_a_id, p.generation_b_id)
            if p.generation_a_id <= p.generation_b_id
            else (p.generation_b_id, p.generation_a_id)
            for p in existing_rows
        }
        if cap is None:
            selected_edges = [
                (gen_a.id, gen_b.id)
                for gen_a, gen_b in combinations(generations, 2)
                if gen_a.model_slug != gen_b.model_slug
            ]
        else:
            new_edges = select_balanced_pairs(
                [(g.id, g.model_slug) for g in generations],
                max_per_generation=cap,
                global_counts=global_counts,
                existing_edges=existing_edges,
                rng=self._rng,
            )
            selected_edges = sorted(existing_edges | set(new_edges))

        records = [self.create_pair(gen_a_id, gen_b_id) for gen_a_id, gen_b_id in selected_edges]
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
