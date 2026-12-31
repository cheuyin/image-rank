"""Leaderboard statistics: Bradley-Terry strengths from decided blind votes.

Counting rules, kept in one place:
- A decisive vote is a win/loss; a tie counts half a win each way.
- "Both bad" counts as a rated pair but neither a win, loss, nor tie:
  it says both images failed, not that they are equal.
- Win rate = (wins + 0.5*ties) / (wins + losses + ties); no decisive
  or tied votes means no win rate and no Elo.
"""

import math
import re
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field

from sqlalchemy.orm import sessionmaker

from evalrig.storage.models import VoteKind
from evalrig.storage.repositories import EvalRepository, GenerationRepository

_PRIOR_WINS = 0.5  # half-win / one match against the field: keeps winless models finite
_ERROR_ENTRY_RE = re.compile(r"([a-z0-9._-]+/[a-z0-9._-]+):\s*(.+)")
_REFUSAL_HINT_RE = re.compile(
    r"(moderation|safety|policy|blocked|refus|nsfw|content[_\s-]?filter|prohibited)",
    re.IGNORECASE,
)


def _extract_refusals(
    run_errors: Iterable[tuple[str, str | None, str]],
) -> dict[str, tuple[str, ...]]:
    """Map model_slug -> sorted distinct prompt ids (or run ids) refused by moderation."""
    found: dict[str, set[str]] = defaultdict(set)
    for run_id, prompt_id, error in run_errors:
        for part in error.split("; "):
            match = _ERROR_ENTRY_RE.match(part.strip())
            if not match:
                continue
            slug, detail = match.group(1), match.group(2)
            # Exclude billing/infra errors (402, 429, 5xx, timeouts).
            if "HTTP 400" in detail or _REFUSAL_HINT_RE.search(detail):
                found[slug].add(prompt_id or run_id)
    return {slug: tuple(sorted(ids)) for slug, ids in found.items()}


def bradley_terry_strengths(
    decisive: Iterable[tuple[str, str]], tied: Iterable[tuple[str, str]]
) -> dict[str, float]:
    """Positive strengths (mean-normalized) fitted by the MM algorithm.

    ``decisive`` items are (winner, loser); ``tied`` items are unordered
    pairs that split the win. Returns {} when fewer than two players
    appear in any match.
    """
    decisive = list(decisive)
    tied = list(tied)
    players = sorted({p for match in decisive for p in match} | {p for m in tied for p in m})
    if len(players) < 2:
        return {}

    wins: dict[str, float] = {p: _PRIOR_WINS for p in players}
    comparisons: dict[tuple[str, str], float] = defaultdict(float)
    for winner, loser in decisive:
        wins[winner] += 1.0
        comparisons[(winner, loser)] += 1.0
        comparisons[(loser, winner)] += 1.0
    for a, b in tied:
        wins[a] += 0.5
        wins[b] += 0.5
        # A tie is one full game split evenly, not half a game.
        comparisons[(a, b)] += 1.0
        comparisons[(b, a)] += 1.0

    opponents: dict[str, list[str]] = defaultdict(list)
    for a, b in comparisons:
        opponents[a].append(b)

    strengths = {p: 1.0 for p in players}
    for _ in range(500):
        updated: dict[str, float] = {}
        for player in players:
            # Prior match against the field: mean strength is 1.0 by normalization.
            denominator = 1.0 / (strengths[player] + 1.0)
            for opponent in opponents[player]:
                denominator += comparisons[(player, opponent)] / (
                    strengths[player] + strengths[opponent]
                )
            updated[player] = wins[player] / denominator
        mean = sum(updated.values()) / len(updated)
        updated = {p: s / mean for p, s in updated.items()}
        if max(abs(updated[p] - strengths[p]) for p in players) < 1e-12:
            strengths = updated
            break
        strengths = updated
    return strengths


def strengths_to_elo(strengths: dict[str, float]) -> dict[str, float]:
    """Center Elo at 1500 on the geometric mean strength."""
    if not strengths:
        return {}
    geo_mean = math.exp(sum(math.log(s) for s in strengths.values()) / len(strengths))
    scale = 400.0 / math.log(10.0)
    return {p: round(1500.0 + scale * math.log(s / geo_mean), 1) for p, s in strengths.items()}


@dataclass(frozen=True)
class ModelStanding:
    model_slug: str
    provider_name: str | None
    elo: float | None
    win_rate: float | None
    wins: int
    losses: int
    ties: int
    pairs_rated: int
    rated_images: int
    avg_cost_usd: float | None
    avg_latency_ms: float | None
    refusals: int = 0
    refused_prompts: tuple[str, ...] = ()


@dataclass(frozen=True)
class Leaderboard:
    entries: tuple[ModelStanding, ...]


@dataclass
class _Scope:
    """Win/loss accounting for one model."""

    wins: int = 0
    losses: int = 0
    ties: int = 0
    pairs_rated: int = 0
    generation_ids: set[str] = field(default_factory=set)

    def win_rate(self) -> float | None:
        decided = self.wins + self.losses + self.ties
        if decided == 0:
            return None
        return round((self.wins + 0.5 * self.ties) / decided * 100, 1)


class StatsService:
    def __init__(self, session_factory: sessionmaker) -> None:
        self._session_factory = session_factory

    def leaderboard(self) -> Leaderboard:
        with self._session_factory() as session:
            decided = EvalRepository(session).list_decided_pairs()
            gen_repo = GenerationRepository(session)
            summaries = gen_repo.list_generation_summaries()
            run_errors = gen_repo.list_run_errors()

        refusals_by_model = _extract_refusals(run_errors)

        overall: dict[str, _Scope] = defaultdict(_Scope)
        decisive: list[tuple[str, str]] = []
        tied: list[tuple[str, str]] = []

        for _pair, vote, gen_a, gen_b in decided:
            if vote.vote is VoteKind.VOID:
                continue
            scope_a, scope_b = overall[gen_a.model_slug], overall[gen_b.model_slug]
            scope_a.pairs_rated += 1
            scope_b.pairs_rated += 1
            scope_a.generation_ids.add(gen_a.id)
            scope_b.generation_ids.add(gen_b.id)
            if vote.vote is VoteKind.BOTH_BAD:
                continue
            if vote.vote is VoteKind.TIE:
                scope_a.ties += 1
                scope_b.ties += 1
                tied.append((gen_a.model_slug, gen_b.model_slug))
                continue
            winner, loser = (gen_a, gen_b) if vote.vote is VoteKind.A else (gen_b, gen_a)
            overall[winner.model_slug].wins += 1
            overall[loser.model_slug].losses += 1
            decisive.append((winner.model_slug, loser.model_slug))

        elo_all = strengths_to_elo(bradley_terry_strengths(decisive, tied))

        costs: dict[str, list[float]] = defaultdict(list)
        latencies: dict[str, list[float]] = defaultdict(list)
        providers: dict[str, str] = {}
        for slug, provider, cost, latency in summaries:
            costs[slug].append(cost)
            if latency is not None:
                latencies[slug].append(latency)
            if provider is not None and slug not in providers:
                providers[slug] = provider

        entries = []
        for slug, scope in overall.items():
            entries.append(
                ModelStanding(
                    model_slug=slug,
                    provider_name=providers.get(slug),
                    elo=elo_all.get(slug),
                    win_rate=scope.win_rate(),
                    wins=scope.wins,
                    losses=scope.losses,
                    ties=scope.ties,
                    pairs_rated=scope.pairs_rated,
                    rated_images=len(scope.generation_ids),
                    avg_cost_usd=(
                        round(sum(costs[slug]) / len(costs[slug]), 6) if costs[slug] else None
                    ),
                    avg_latency_ms=(
                        round(sum(latencies[slug]) / len(latencies[slug]), 1)
                        if latencies[slug]
                        else None
                    ),
                    refusals=len(refusals_by_model.get(slug, ())),
                    refused_prompts=refusals_by_model.get(slug, ()),
                )
            )
        entries.sort(
            key=lambda e: (
                e.elo is None,
                -(e.elo or 0.0),
                -e.pairs_rated,
                e.model_slug,
            )
        )
        return Leaderboard(entries=tuple(entries))
