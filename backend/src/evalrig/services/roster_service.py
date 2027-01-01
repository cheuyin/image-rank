"""Roster league: catalog discovery, candidate screening, qualifying, promotion.

Rules (design decisions, recorded here so they live in one place):
- Target league size is 9 (Season 2 budget league). A qualifying pass fills
  a vacancy first; only at full size does it swap out the last-place active
  model.
- Screening is free: big-lab slug prefix + a text-to-image capable
  endpoint. Price is displayed, never a gate (quality first).
- Qualifying: challenger vs champion + median (by current Elo, frozen
  at preview) on 3 randomly drawn bank prompts. Pass = finish top-half
  of the 3-way mini-league (strictly ahead of the weaker opponent);
  an exact strength tie triggers one playoff prompt, after which the
  comparison is strict.
- Seats change via qualifying passes, auto-retirement of vanished slugs,
  or explicit manual retirement (logged in roster_proposals). Approvals
  gate spend, not outcomes.
"""

import asyncio
import random
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy.orm import Session, sessionmaker

from evalrig.providers.base import EndpointInfo, ImageModelInfo, ImageProvider, ProviderError
from evalrig.services.generation_service import GenerationService, RunInput
from evalrig.services.stats_service import (
    StatsService,
    bradley_terry_strengths,
)
from evalrig.storage.models import (
    PromptRow,
    ProposalKind,
    ProposalStatus,
    RosterEntryRow,
    RosterProposalRow,
    RosterSettingsRow,
    RosterStatus,
    VoteKind,
)
from evalrig.storage.repositories import (
    EvalRepository,
    GenerationRepository,
    PromptRepository,
    RosterRepository,
)

TARGET_SIZE = 9
DEFAULT_REQUIRE_2K = True
DEFAULT_MAX_PRICE_USD = 0.03
QUALIFY_PROMPTS = 3
QUALIFY_ASPECT = "16:9"
QUALIFY_RESOLUTION = "2K"


class RosterNotFoundError(Exception):
    pass


class RosterValidationError(Exception):
    pass


class RosterConflictError(Exception):
    pass


class RosterSyncError(Exception):
    pass


@dataclass(frozen=True)
class SyncResult:
    discovered: int
    proposals_created: int
    retired: list[str]


@dataclass(frozen=True)
class QualifyPreview:
    proposal_id: str
    model_slug: str
    champion_slug: str | None
    median_slug: str | None
    prompt_ids: list[str]
    prompt_labels: list[str]
    generations: int
    est_cost_usd: float
    expected_votes: int


@dataclass(frozen=True)
class RosterSettingsRecord:
    target_size: int
    require_2k: bool
    max_price_usd: float | None


@dataclass(frozen=True)
class CatalogModelRecord:
    id: str
    name: str
    lab: str
    input_modalities: tuple[str, ...]
    supported_resolutions: tuple[str, ...]
    supports_2k: bool
    price_2k_usd: float | None
    is_token_billed: bool
    roster_status: str | None
    matches_filter: bool


def _settings_record(row: RosterSettingsRow) -> RosterSettingsRecord:
    return RosterSettingsRecord(
        target_size=row.target_size,
        require_2k=row.require_2k,
        max_price_usd=row.max_price_usd,
    )


def _supports_2k(model: ImageModelInfo) -> bool:
    return any("2k" in r.lower() for r in model.supported_resolutions)


def _pricing_summary(endpoints: list[EndpointInfo]) -> tuple[float | None, bool]:
    """Return (min_2k_or_base_price_usd, is_token_billed) across endpoints."""
    prices = [
        p
        for e in endpoints
        if (p := e.price_2k_usd if e.price_2k_usd is not None else e.cost_usd) is not None
    ]
    if prices:
        return min(prices), False
    return None, any(e.is_token_billed for e in endpoints)


def _matches_filters(
    model: ImageModelInfo,
    price_2k_usd: float | None,
    *,
    require_2k: bool,
    max_price_usd: float | None,
) -> bool:
    if require_2k and not _supports_2k(model):
        return False
    if max_price_usd is not None:
        if price_2k_usd is None:
            return False
        if price_2k_usd > max_price_usd + 1e-9:
            return False
    return True
def _lab_of(model_slug: str) -> str:
    return model_slug.split("/", 1)[0] if "/" in model_slug else model_slug


def _is_text_to_image(model: ImageModelInfo, endpoint_count: int) -> bool:
    """Screen: must accept text input (editing support is a bonus, not a veto).

    Most flagship image models accept both text and optional image input;
    requiring text alone would exclude exactly the models worth ranking.
    Image-only models (no text) cannot join text-prompt pairs and are
    screened out. Empty modality data falls back to "has endpoints".
    """
    modalities = {m.lower() for m in model.input_modalities}
    if not modalities:
        return endpoint_count > 0
    return "text" in modalities


class RosterService:
    def __init__(
        self,
        session_factory: sessionmaker,
        provider: ImageProvider,
        generation_service: GenerationService,
        prompt_sampler: Callable[[list[PromptRow], int], list[PromptRow]] | None = None,
    ) -> None:
        self._session_factory = session_factory
        self._provider = provider
        self._generation_service = generation_service
        self._prompt_sampler = prompt_sampler or (
            lambda rows, k: random.sample(rows, min(k, len(rows)))
        )
        self._sync_lock = asyncio.Lock()

    # -- seeding ---------------------------------------------------------

    def ensure_seeded(self) -> None:
        with self._session_factory() as session:
            roster = RosterRepository(session)
            settings = roster.get_settings()
            if roster.list_entries():
                return
            slugs = GenerationRepository(session).list_model_slugs_by_first_use()
            for index, slug in enumerate(slugs):
                seated = index < settings.target_size
                roster.add_entry(
                    RosterEntryRow(
                        model_slug=slug,
                        lab=_lab_of(slug),
                        status=RosterStatus.ACTIVE if seated else RosterStatus.ARCHIVED,
                        seated_at=datetime.now(UTC) if seated else None,
                    )
                )

    # -- settings ---------------------------------------------------------

    def get_settings(self) -> RosterSettingsRecord:
        self.ensure_seeded()
        with self._session_factory() as session:
            return _settings_record(RosterRepository(session).get_settings())

    def update_settings(
        self,
        *,
        target_size: int | None = None,
        require_2k: bool | None = None,
        max_price_usd: float | None = None,
        update_max_price: bool = False,
    ) -> RosterSettingsRecord:
        self.ensure_seeded()
        with self._session_factory() as session:
            roster = RosterRepository(session)
            settings = roster.get_settings()
            if target_size is not None:
                if target_size < 1:
                    raise RosterValidationError("target_size must be at least 1")
                active_count = sum(
                    1 for e in roster.list_entries() if e.status is RosterStatus.ACTIVE
                )
                if target_size < active_count:
                    raise RosterValidationError(
                        f"cannot lower seats below current active count ({active_count}); "
                        "retire a model first"
                    )
                settings.target_size = target_size
            if require_2k is not None:
                settings.require_2k = require_2k
            if update_max_price:
                if max_price_usd is not None and max_price_usd < 0:
                    raise RosterValidationError("max_price_usd must be non-negative")
                settings.max_price_usd = max_price_usd
            return _settings_record(roster.save_settings(settings))

    def retire_entry(self, entry_id: str) -> RosterEntryRow:
        """Manually retire an active roster model, preserving all eval history."""
        self.ensure_seeded()
        with self._session_factory() as session:
            roster = RosterRepository(session)
            entry = roster.get_entry(entry_id)
            if entry is None:
                raise RosterNotFoundError(f"roster entry not found: {entry_id}")
            if entry.status is not RosterStatus.ACTIVE:
                raise RosterConflictError(
                    f"only active roster entries can be retired (got {entry.status.value})"
                )
            entry.status = RosterStatus.RETIRED
            roster.save_entry(entry)
            roster.add_proposal(
                RosterProposalRow(
                    kind=ProposalKind.RETIRE,
                    status=ProposalStatus.COMPLETED,
                    model_slug=entry.model_slug,
                    lab=entry.lab,
                    payload_json={"reason": "manually retired"},
                    decided_at=datetime.now(UTC),
                )
            )
            return entry

    # -- reads ------------------------------------------------------------

    def list_roster(self) -> tuple[list[RosterEntryRow], RosterSettingsRecord]:
        self.ensure_seeded()
        with self._session_factory() as session:
            roster = RosterRepository(session)
            return (
                roster.list_entries(),
                _settings_record(roster.get_settings()),
            )

    def list_proposals(self, limit: int = 100) -> list[RosterProposalRow]:
        self.ensure_seeded()
        with self._session_factory() as session:
            return RosterRepository(session).list_proposals(limit=limit)

    # -- discovery ---------------------------------------------------------

    async def sync_catalog(self) -> SyncResult:
        async with self._sync_lock:
            return await self._sync_catalog_locked()

    async def _sync_catalog_locked(self) -> SyncResult:
        self.ensure_seeded()
        try:
            models = await self._provider.list_image_models()
        except ProviderError as exc:
            raise RosterSyncError(f"catalog discovery failed: {exc}") from exc
        catalog_ids = {m.id for m in models}
        created = 0
        retired: list[str] = []

        with self._session_factory() as session:
            roster = RosterRepository(session)
            known = roster.known_slugs()
            settings = _settings_record(roster.get_settings())
            pending = [m for m in models if m.id not in known]

        unique_pending: list[ImageModelInfo] = []
        seen_this_sync: set[str] = set()
        for model in pending:
            # The catalog can list a model twice; known_slugs is a snapshot.
            if model.id in seen_this_sync:
                continue
            seen_this_sync.add(model.id)
            unique_pending.append(model)

        sem = asyncio.Semaphore(8)

        async def _fetch_endpoints(
            model: ImageModelInfo,
        ) -> tuple[ImageModelInfo, list[EndpointInfo]]:
            async with sem:
                try:
                    return model, await self._provider.list_model_endpoints(model.id)
                except ProviderError:
                    return model, []

        fetched = await asyncio.gather(*(_fetch_endpoints(m) for m in unique_pending))

        for model, endpoints in fetched:
            if not _is_text_to_image(model, len(endpoints)):
                continue
            price_2k_usd, is_token_billed = _pricing_summary(endpoints)
            if not _matches_filters(
                model,
                price_2k_usd,
                require_2k=settings.require_2k,
                max_price_usd=settings.max_price_usd,
            ):
                continue
            with self._session_factory() as session:
                roster = RosterRepository(session)
                # Re-check inside the write transaction so concurrent callers cannot duplicate.
                if model.id in roster.known_slugs():
                    continue
                roster.add_proposal(
                    RosterProposalRow(
                        kind=ProposalKind.CANDIDATE,
                        status=ProposalStatus.PENDING,
                        model_slug=model.id,
                        lab=_lab_of(model.id),
                        payload_json={
                            "name": model.name,
                            "price_est_usd": price_2k_usd,
                            "is_token_billed": is_token_billed,
                            "supports_2k": _supports_2k(model),
                            "capabilities": list(model.input_modalities),
                            "endpoint_count": len(endpoints),
                        },
                    )
                )
            created += 1

        with self._session_factory() as session:
            roster = RosterRepository(session)
            # An empty catalog response is a discovery failure, not a mass
            # delisting. Never retire anyone on zero evidence.
            for entry in roster.list_entries() if catalog_ids else []:
                if entry.status in (RosterStatus.ACTIVE, RosterStatus.CHALLENGER) and (
                    entry.model_slug not in catalog_ids
                ):
                    was_active = entry.status is RosterStatus.ACTIVE
                    entry.status = RosterStatus.RETIRED if was_active else RosterStatus.ARCHIVED
                    roster.save_entry(entry)
                    roster.add_proposal(
                        RosterProposalRow(
                            kind=ProposalKind.RETIRE,
                            status=ProposalStatus.COMPLETED,
                            model_slug=entry.model_slug,
                            lab=entry.lab,
                            payload_json={"reason": "slug vanished from catalog"},
                            decided_at=datetime.now(UTC),
                        )
                    )
                    retired.append(entry.model_slug)

        self.try_resolve_challengers()
        return SyncResult(
            discovered=len(models), proposals_created=created, retired=retired
        )

    async def browse_catalog(
        self,
        *,
        require_2k: bool | None = None,
        max_price_usd: float | None = None,
        override_max_price: bool = False,
    ) -> list[CatalogModelRecord]:
        """List all text-to-image catalog models annotated with filter matches."""
        self.ensure_seeded()
        try:
            models = await self._provider.list_image_models()
        except ProviderError as exc:
            raise RosterSyncError(f"catalog discovery failed: {exc}") from exc

        with self._session_factory() as session:
            roster = RosterRepository(session)
            settings = _settings_record(roster.get_settings())
            status_by_slug = {e.model_slug: e.status.value for e in roster.list_entries()}

        eff_require_2k = settings.require_2k if require_2k is None else require_2k
        eff_max_price = max_price_usd if override_max_price else settings.max_price_usd

        unique_models: list[ImageModelInfo] = []
        seen: set[str] = set()
        for model in models:
            if model.id in seen:
                continue
            seen.add(model.id)
            unique_models.append(model)

        sem = asyncio.Semaphore(8)

        async def _enrich(model: ImageModelInfo) -> CatalogModelRecord | None:
            async with sem:
                try:
                    endpoints = await self._provider.list_model_endpoints(model.id)
                except ProviderError:
                    endpoints = []
            if not _is_text_to_image(model, len(endpoints)):
                return None
            price_2k, is_token_billed = _pricing_summary(endpoints)
            matches = _matches_filters(
                model,
                price_2k,
                require_2k=eff_require_2k,
                max_price_usd=eff_max_price,
            )
            return CatalogModelRecord(
                id=model.id,
                name=model.name,
                lab=_lab_of(model.id),
                input_modalities=model.input_modalities,
                supported_resolutions=model.supported_resolutions,
                supports_2k=_supports_2k(model),
                price_2k_usd=price_2k,
                is_token_billed=is_token_billed,
                roster_status=status_by_slug.get(model.id),
                matches_filter=matches,
            )

        enriched = await asyncio.gather(*(_enrich(m) for m in unique_models))
        records = [r for r in enriched if r is not None]
        records.sort(
            key=lambda r: (
                not r.matches_filter,
                r.price_2k_usd is None,
                r.price_2k_usd if r.price_2k_usd is not None else float("inf"),
                r.id,
            )
        )
        return records

    # -- qualifying ---------------------------------------------------------

    def _opponents(self, session: Session) -> tuple[str | None, str | None]:
        """Champion + median active slugs by current Elo (frozen at preview)."""
        actives = [
            e
            for e in RosterRepository(session).list_entries()
            if e.status is RosterStatus.ACTIVE
        ]
        if not actives:
            return None, None
        board = StatsService(self._session_factory).leaderboard()
        elo_by_slug = {e.model_slug: e.elo for e in board.entries}
        ranked = sorted(
            actives,
            key=lambda e: (-(elo_by_slug.get(e.model_slug) or float("-inf")), e.model_slug),
        )
        champion = ranked[0].model_slug
        median = ranked[len(ranked) // 2].model_slug if len(ranked) > 1 else None
        if median == champion:
            median = ranked[-1].model_slug if len(ranked) > 1 else None
        return champion, median

    def _unit_costs(self, session: Session) -> dict[str, float]:
        costs: dict[str, list[float]] = {}
        summaries = GenerationRepository(session).list_generation_summaries()
        for slug, _provider, cost, _latency in summaries:
            costs.setdefault(slug, []).append(cost)
        return {slug: sum(vals) / len(vals) for slug, vals in costs.items() if vals}

    async def preview_qualify(self, proposal_id: str) -> QualifyPreview:
        self.ensure_seeded()
        with self._session_factory() as session:
            roster = RosterRepository(session)
            proposal = roster.get_proposal(proposal_id)
            if proposal is None:
                raise RosterNotFoundError(f"proposal not found: {proposal_id}")
            if (
                proposal.status is not ProposalStatus.PENDING
                or proposal.kind is not ProposalKind.CANDIDATE
            ):
                raise RosterConflictError("proposal is not an actionable candidate")
            plan = proposal.payload_json.get("plan")
            if plan:
                return await self._preview_from_plan(proposal, plan)
            champion, median = self._opponents(session)
            if champion is None and median is None:
                raise RosterValidationError("no active roster models to qualify against")
            prompts = PromptRepository(session).list_prompts()
            if not prompts:
                raise RosterValidationError("prompt bank is empty")
            chosen = self._prompt_sampler(prompts, QUALIFY_PROMPTS)
            plan = {
                "champion_slug": champion,
                "median_slug": median,
                "prompt_ids": [p.id for p in chosen],
                "prompt_labels": [p.label for p in chosen],
                "opponents": [s for s in (champion, median) if s],
            }
            proposal.payload_json = {**proposal.payload_json, "plan": plan}
            roster.save_proposal(proposal)
            return await self._preview_from_plan(proposal, plan)

    async def _preview_from_plan(
        self, proposal: RosterProposalRow, plan: dict
    ) -> QualifyPreview:
        opponents: list[str] = plan["opponents"]
        slugs = [proposal.model_slug, *opponents]
        with self._session_factory() as session:
            unit = self._unit_costs(session)
        for slug in slugs:
            if slug not in unit:
                try:
                    endpoints = await self._provider.list_model_endpoints(slug)
                except ProviderError:
                    endpoints = []
                prices = [e.cost_usd for e in endpoints if e.cost_usd is not None]
                unit[slug] = min(prices) if prices else 0.07
        prompt_count = len(plan["prompt_ids"])
        return QualifyPreview(
            proposal_id=proposal.id,
            model_slug=proposal.model_slug,
            champion_slug=plan["champion_slug"],
            median_slug=plan["median_slug"],
            prompt_ids=list(plan["prompt_ids"]),
            prompt_labels=list(plan["prompt_labels"]),
            generations=len(slugs) * prompt_count,
            est_cost_usd=round(sum(unit[s] for s in slugs) * prompt_count, 2),
            expected_votes=prompt_count * len(opponents),
        )

    def approve_qualify(self, proposal_id: str) -> list[str]:
        """Start qualifying generations; returns run ids to execute in background."""
        self.ensure_seeded()
        with self._session_factory() as session:
            roster = RosterRepository(session)
            proposal = roster.get_proposal(proposal_id)
            if proposal is None:
                raise RosterNotFoundError(f"proposal not found: {proposal_id}")
            if proposal.status is not ProposalStatus.PENDING:
                raise RosterConflictError("proposal already decided")
            plan = proposal.payload_json.get("plan")
            if not plan:
                raise RosterValidationError("preview the qualifying plan before approving")
            entry = roster.get_entry_by_slug(proposal.model_slug)
            if entry is None:
                entry = roster.add_entry(
                    RosterEntryRow(
                        model_slug=proposal.model_slug,
                        lab=proposal.lab,
                        status=RosterStatus.CHALLENGER,
                    )
                )
            else:
                entry.status = RosterStatus.CHALLENGER
                roster.save_entry(entry)
            run_ids: list[str] = []
            models = [proposal.model_slug, *plan["opponents"]]
            for prompt_id in plan["prompt_ids"]:
                prompt_row = PromptRepository(session).get(prompt_id)
                if prompt_row is None:
                    continue
                record = self._generation_service.create_run(
                    RunInput(
                        prompt_text=prompt_row.prompt,
                        prompt_id=prompt_row.id,
                        aspect_ratio=QUALIFY_ASPECT,
                        resolution=QUALIFY_RESOLUTION,
                        count=1,
                        model_slugs=models,
                    )
                )
                run_ids.append(record.id)
            proposal.payload_json = {
                **proposal.payload_json,
                "stage": "qualifying",
                "run_ids": run_ids,
            }
            proposal.status = ProposalStatus.APPROVED
            proposal.decided_at = datetime.now(UTC)
            roster.save_proposal(proposal)
            return run_ids

    def dismiss_proposal(self, proposal_id: str) -> None:
        with self._session_factory() as session:
            roster = RosterRepository(session)
            proposal = roster.get_proposal(proposal_id)
            if proposal is None:
                raise RosterNotFoundError(f"proposal not found: {proposal_id}")
            if proposal.status is not ProposalStatus.PENDING:
                raise RosterConflictError("proposal already decided")
            proposal.status = ProposalStatus.DISMISSED
            proposal.decided_at = datetime.now(UTC)
            roster.save_proposal(proposal)

    # -- resolution ---------------------------------------------------------

    def try_resolve_challengers(self) -> list[str]:
        """Evaluate challengers whose qualifying pairs are all decided.

        Returns run ids for any playoff generations started (caller schedules).
        """
        self.ensure_seeded()
        playoff_runs: list[str] = []
        with self._session_factory() as session:
            roster = RosterRepository(session)
            entries = [
                e for e in roster.list_entries() if e.status is RosterStatus.CHALLENGER
            ]
            proposals = {
                p.model_slug: p
                for p in roster.list_proposals(limit=500)
                if p.kind is ProposalKind.CANDIDATE and p.status is ProposalStatus.APPROVED
            }
        for entry in entries:
            proposal = proposals.get(entry.model_slug)
            if proposal is None:
                continue
            started = self._evaluate_challenger(entry, proposal)
            playoff_runs.extend(started)
        return playoff_runs

    def _evaluate_challenger(
        self, entry: RosterEntryRow, proposal: RosterProposalRow
    ) -> list[str]:
        payload = dict(proposal.payload_json)
        plan = payload.get("plan") or {}
        run_ids: list[str] = list(payload.get("run_ids") or [])
        opponents: list[str] = list(plan.get("opponents") or [])
        if not run_ids or not opponents:
            return []
        stage = payload.get("stage", "qualifying")

        playoff_run_ids = payload.get("playoff_run_ids") or []
        relevant_runs = set(run_ids) | set(playoff_run_ids)
        with self._session_factory() as session:
            eval_repo = EvalRepository(session)
            decided = eval_repo.list_decided_pairs()
            open_pairs = eval_repo.list_open_pairs(limit=100000)
            gen_repo = GenerationRepository(session)
            has_open_challenger_pair = False
            for open_pair in open_pairs:
                gens = [
                    gen_repo.get_generation(open_pair.generation_a_id),
                    gen_repo.get_generation(open_pair.generation_b_id),
                ]
                if any(
                    g is not None
                    and g.run_id in relevant_runs
                    and g.model_slug == entry.model_slug
                    for g in gens
                ):
                    has_open_challenger_pair = True
                    break
        if has_open_challenger_pair:
            return []

        matches = []
        challenger_pairs = 0
        for _pair, vote, gen_a, gen_b in decided:
            if gen_a.run_id not in relevant_runs and gen_b.run_id not in relevant_runs:
                continue
            pair_slugs = {gen_a.model_slug, gen_b.model_slug}
            if entry.model_slug not in pair_slugs:
                continue
            if not pair_slugs.issubset({entry.model_slug, *opponents}):
                continue
            challenger_pairs += 1
            if vote.vote is VoteKind.BOTH_BAD:
                matches.append(("both_bad", gen_a.model_slug, gen_b.model_slug))
            elif vote.vote is VoteKind.TIE:
                matches.append(("tie", gen_a.model_slug, gen_b.model_slug))
            else:
                winner, loser = (
                    (gen_a, gen_b) if vote.vote is VoteKind.A else (gen_b, gen_a)
                )
                matches.append(("win", winner.model_slug, loser.model_slug))

        if challenger_pairs == 0:
            self._fail_challenger(entry, proposal, payload, "no decided qualifying pairs")
            return []

        decisive = [
            (winner, loser) for kind, winner, loser in matches if kind == "win"
        ]
        tied = [(a, b) for kind, a, b in matches if kind == "tie"]
        strengths = bradley_terry_strengths(decisive, tied)
        if entry.model_slug not in strengths:
            return []
        weaker_opponent = min(
            (s for s in opponents if s in strengths),
            key=lambda s: strengths[s],
            default=None,
        )
        if weaker_opponent is None:
            return []
        chal_strength = strengths[entry.model_slug]
        opp_strength = strengths[weaker_opponent]

        if abs(chal_strength - opp_strength) < 1e-9:
            if stage == "qualifying":
                return [self._start_playoff(entry, proposal, payload, plan)]
            self._fail_challenger(entry, proposal, payload, "tied after playoff")
            return []

        if chal_strength > opp_strength:
            self._promote_challenger(entry, proposal, payload, strengths)
        else:
            self._fail_challenger(entry, proposal, payload, "finished last in mini-league")
        return []

    def _start_playoff(
        self,
        entry: RosterEntryRow,
        proposal: RosterProposalRow,
        payload: dict,
        plan: dict,
    ) -> str:
        with self._session_factory() as session:
            proposal = RosterRepository(session).get_proposal(proposal.id) or proposal
            prompts = PromptRepository(session).list_prompts()
            remaining = [p for p in prompts if p.id not in plan.get("prompt_ids", [])]
            pool = remaining or prompts
            chosen = self._prompt_sampler(pool, 1)[0]
            record = self._generation_service.create_run(
                RunInput(
                    prompt_text=chosen.prompt,
                    prompt_id=chosen.id,
                    aspect_ratio=QUALIFY_ASPECT,
                    resolution=QUALIFY_RESOLUTION,
                    count=1,
                    model_slugs=[entry.model_slug, *plan["opponents"]],
                )
            )
            payload["stage"] = "playoff"
            payload["playoff_run_ids"] = [record.id]
            payload["playoff_prompt_id"] = chosen.id
            proposal.payload_json = payload
            RosterRepository(session).save_proposal(proposal)
            return record.id

    def _promote_challenger(
        self,
        entry: RosterEntryRow,
        proposal: RosterProposalRow,
        payload: dict,
        strengths: dict[str, float],
    ) -> None:
        with self._session_factory() as session:
            roster = RosterRepository(session)
            entry = roster.get_entry_by_slug(entry.model_slug) or entry
            proposal = roster.get_proposal(proposal.id) or proposal
            actives = [
                e for e in roster.list_entries() if e.status is RosterStatus.ACTIVE
            ]
            swapped_out: str | None = None
            target_size = roster.get_settings().target_size
            mode = "refill" if len(actives) < target_size else "swap"
            if mode == "swap":
                elo_by_slug = {
                    e.model_slug: e.elo
                    for e in StatsService(self._session_factory).leaderboard().entries
                }
                last = min(
                    actives,
                    key=lambda e: (elo_by_slug.get(e.model_slug) or float("-inf"), e.model_slug),
                )
                last.status = RosterStatus.RETIRED
                roster.save_entry(last)
                swapped_out = last.model_slug
            entry.status = RosterStatus.ACTIVE
            entry.seated_at = datetime.now(UTC)
            roster.save_entry(entry)
            payload["outcome"] = "promoted"
            payload["mini_league_strengths"] = strengths
            proposal.payload_json = payload
            proposal.status = ProposalStatus.COMPLETED
            proposal.decided_at = datetime.now(UTC)
            roster.save_proposal(proposal)
            roster.add_proposal(
                RosterProposalRow(
                    kind=ProposalKind.PROMOTION,
                    status=ProposalStatus.COMPLETED,
                    model_slug=entry.model_slug,
                    lab=entry.lab,
                    payload_json={
                        "mode": mode,
                        "swapped_out_slug": swapped_out,
                        "mini_league_strengths": strengths,
                    },
                    decided_at=datetime.now(UTC),
                )
            )

    def _fail_challenger(
        self,
        entry: RosterEntryRow,
        proposal: RosterProposalRow,
        payload: dict,
        reason: str,
    ) -> None:
        with self._session_factory() as session:
            roster = RosterRepository(session)
            entry = roster.get_entry_by_slug(entry.model_slug) or entry
            proposal = roster.get_proposal(proposal.id) or proposal
            entry.status = RosterStatus.ARCHIVED
            roster.save_entry(entry)
            payload["outcome"] = "failed"
            payload["fail_reason"] = reason
            proposal.payload_json = payload
            proposal.status = ProposalStatus.COMPLETED
            proposal.decided_at = datetime.now(UTC)
            roster.save_proposal(proposal)
