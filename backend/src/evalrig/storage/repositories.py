"""Repository functions: all SQL lives here; services own transactions."""

from datetime import UTC, datetime

from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, aliased

from evalrig.storage.models import (
    EvalPairRow,
    GenerationRow,
    GenerationRunRow,
    PromptRow,
    RosterEntryRow,
    RosterProposalRow,
    RosterSettingsRow,
    RunStatus,
    TestGenerationRow,
    VoteKind,
    VoteRow,
)


class PromptSeed(BaseModel):
    """One row of the versioned prompt-bank seed file."""

    id: str
    label: str
    tag: str | None = None
    prompt: str
    version: int = 1


class PromptRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list_prompts(self) -> list[PromptRow]:
        stmt = select(PromptRow).order_by(PromptRow.id)
        return list(self._session.scalars(stmt))

    def get(self, prompt_id: str) -> PromptRow | None:
        return self._session.get(PromptRow, prompt_id)

    def add(self, prompt: PromptRow) -> PromptRow:
        self._session.add(prompt)
        self._session.commit()
        self._session.refresh(prompt)
        return prompt

    def save(self, prompt: PromptRow) -> PromptRow:
        self._session.commit()
        self._session.refresh(prompt)
        return prompt

    def seed(self, prompts: list[PromptSeed]) -> int:
        """Idempotent upsert by id.

        A seed row overwrites the stored prompt only when its version is
        strictly newer, so local edits (which bump the version) survive
        restarts while deliberate seed-file upgrades still land.
        """
        inserted = 0
        for seed in prompts:
            row = self._session.get(PromptRow, seed.id)
            if row is None:
                self._session.add(PromptRow(**seed.model_dump()))
                inserted += 1
            elif seed.version > row.version:
                for field, value in seed.model_dump().items():
                    setattr(row, field, value)
        self._session.commit()
        return inserted


class GenerationRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def create_run(self, run: GenerationRunRow) -> GenerationRunRow:
        self._session.add(run)
        self._session.commit()
        self._session.refresh(run)
        return run

    def get_run(self, run_id: str) -> GenerationRunRow | None:
        return self._session.get(GenerationRunRow, run_id)

    def list_runs(self, limit: int = 20) -> list[GenerationRunRow]:
        stmt = select(GenerationRunRow).order_by(GenerationRunRow.created_at.desc()).limit(limit)
        return list(self._session.scalars(stmt))

    def mark_running(self, run: GenerationRunRow) -> None:
        run.status = RunStatus.RUNNING
        self._session.commit()

    def finish_run(
        self, run: GenerationRunRow, *, total_cost_usd: float, error: str | None, completed: bool
    ) -> None:
        run.total_cost_usd = total_cost_usd
        run.error = error
        run.status = RunStatus.COMPLETED if completed else RunStatus.FAILED
        run.completed_at = datetime.now(UTC)
        self._session.commit()

    def add_generation(self, generation: GenerationRow) -> GenerationRow:
        self._session.add(generation)
        self._session.commit()
        self._session.refresh(generation)
        return generation

    def list_generations(self, run_id: str | None = None, limit: int = 100) -> list[GenerationRow]:
        stmt = select(GenerationRow).order_by(GenerationRow.created_at.desc()).limit(limit)
        if run_id is not None:
            stmt = stmt.where(GenerationRow.run_id == run_id)
        return list(self._session.scalars(stmt))

    def get_generation(self, generation_id: str) -> GenerationRow | None:
        return self._session.get(GenerationRow, generation_id)

    def list_model_slugs_by_first_use(self) -> list[str]:
        """Distinct generation model slugs, earliest generation first."""
        stmt = (
            select(GenerationRow.model_slug)
            .group_by(GenerationRow.model_slug)
            .order_by(func.min(GenerationRow.created_at))
        )
        return list(self._session.scalars(stmt))

    def get_by_sha256(self, sha256: str) -> GenerationRow | None:
        return self._session.scalar(select(GenerationRow).where(GenerationRow.sha256 == sha256))

    def list_generation_summaries(
        self,
    ) -> list[tuple[str, str | None, float, float | None]]:
        """(model_slug, provider, cost, latency) per generation, newest first."""
        stmt = (
            select(
                GenerationRow.model_slug,
                GenerationRow.provider_name,
                GenerationRow.cost_usd,
                GenerationRow.latency_ms,
            )
            .order_by(GenerationRow.created_at.desc())
        )
        rows = self._session.execute(stmt)
        return [(slug, provider, cost, latency) for slug, provider, cost, latency in rows]

    def list_run_errors(self) -> list[tuple[str, str | None, str]]:
        """(run_id, prompt_id, error) for every run that recorded an error."""
        stmt = select(
            GenerationRunRow.id,
            GenerationRunRow.prompt_id,
            GenerationRunRow.error,
        ).where(GenerationRunRow.error.is_not(None))
        return [
            (run_id, prompt_id, error)
            for run_id, prompt_id, error in self._session.execute(stmt)
            if error
        ]


class EvalRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def create_pair(self, pair: EvalPairRow) -> EvalPairRow:
        self._session.add(pair)
        self._session.commit()
        self._session.refresh(pair)
        return pair

    def get_pair(self, pair_id: str) -> EvalPairRow | None:
        return self._session.get(EvalPairRow, pair_id)

    def find_pair(self, generation_a_id: str, generation_b_id: str) -> EvalPairRow | None:
        """Existing pair for this unordered generation pair, in either slot order."""
        stmt = select(EvalPairRow).where(
            or_(
                (EvalPairRow.generation_a_id == generation_a_id)
                & (EvalPairRow.generation_b_id == generation_b_id),
                (EvalPairRow.generation_a_id == generation_b_id)
                & (EvalPairRow.generation_b_id == generation_a_id),
            )
        )
        return self._session.scalar(stmt)

    def list_open_pairs(self, limit: int = 100) -> list[EvalPairRow]:
        stmt = (
            select(EvalPairRow)
            .outerjoin(VoteRow, VoteRow.pair_id == EvalPairRow.id)
            .where(VoteRow.id.is_(None))
            .order_by(EvalPairRow.created_at)
            .limit(limit)
        )
        return list(self._session.scalars(stmt))

    def upsert_vote(
        self, pair_id: str, vote: VoteKind, reason_codes: list[str], note: str
    ) -> VoteRow:
        row = self._session.scalar(select(VoteRow).where(VoteRow.pair_id == pair_id))
        if row is None:
            row = VoteRow(pair_id=pair_id, vote=vote, reason_codes=reason_codes, note=note)
            self._session.add(row)
        else:
            row.vote = vote
            row.reason_codes = reason_codes
            row.note = note
        self._session.commit()
        self._session.refresh(row)
        return row

    def delete_vote(self, pair_id: str) -> bool:
        row = self._session.scalar(select(VoteRow).where(VoteRow.pair_id == pair_id))
        if row is None:
            return False
        self._session.delete(row)
        self._session.commit()
        return True

    def list_votes(self) -> list[VoteRow]:
        return list(self._session.scalars(select(VoteRow)))

    def list_decided_pairs(
        self,
    ) -> list[tuple[EvalPairRow, VoteRow, GenerationRow, GenerationRow]]:
        """Voted pairs joined to both generations (canonical a/b slots)."""
        gen_a = aliased(GenerationRow)
        gen_b = aliased(GenerationRow)
        stmt = (
            select(EvalPairRow, VoteRow, gen_a, gen_b)
            .join(VoteRow, VoteRow.pair_id == EvalPairRow.id)
            .join(gen_a, gen_a.id == EvalPairRow.generation_a_id)
            .join(gen_b, gen_b.id == EvalPairRow.generation_b_id)
            .order_by(EvalPairRow.created_at)
        )
        return [(pair, vote, a, b) for pair, vote, a, b in self._session.execute(stmt)]

    def list_pairs_for_run(self, run_id: str) -> list[EvalPairRow]:
        """All pairs whose generations belong to a given run."""
        gen_a = aliased(GenerationRow)
        gen_b = aliased(GenerationRow)
        stmt = (
            select(EvalPairRow)
            .join(gen_a, gen_a.id == EvalPairRow.generation_a_id)
            .join(gen_b, gen_b.id == EvalPairRow.generation_b_id)
            .where((gen_a.run_id == run_id) & (gen_b.run_id == run_id))
            .order_by(EvalPairRow.created_at)
        )
        return list(self._session.scalars(stmt))

    def model_pair_counts(self) -> dict[tuple[str, str], int]:
        """Count of existing pairs per unordered (model_a, model_b) matchup."""
        gen_a = aliased(GenerationRow)
        gen_b = aliased(GenerationRow)
        stmt = (
            select(gen_a.model_slug, gen_b.model_slug)
            .select_from(EvalPairRow)
            .join(gen_a, gen_a.id == EvalPairRow.generation_a_id)
            .join(gen_b, gen_b.id == EvalPairRow.generation_b_id)
        )
        counts: dict[tuple[str, str], int] = {}
        for slug_a, slug_b in self._session.execute(stmt):
            key = (slug_a, slug_b) if slug_a <= slug_b else (slug_b, slug_a)
            counts[key] = counts.get(key, 0) + 1
        return counts


class RosterRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list_entries(self) -> list[RosterEntryRow]:
        stmt = select(RosterEntryRow).order_by(RosterEntryRow.created_at)
        return list(self._session.scalars(stmt))

    def get_entry(self, entry_id: str) -> RosterEntryRow | None:
        return self._session.get(RosterEntryRow, entry_id)

    def get_entry_by_slug(self, model_slug: str) -> RosterEntryRow | None:
        return self._session.scalar(
            select(RosterEntryRow).where(RosterEntryRow.model_slug == model_slug)
        )

    def add_entry(self, entry: RosterEntryRow) -> RosterEntryRow:
        self._session.add(entry)
        self._session.commit()
        self._session.refresh(entry)
        return entry

    def save_entry(self, entry: RosterEntryRow) -> RosterEntryRow:
        self._session.commit()
        self._session.refresh(entry)
        return entry

    def add_proposal(self, proposal: RosterProposalRow) -> RosterProposalRow:
        self._session.add(proposal)
        self._session.commit()
        self._session.refresh(proposal)
        return proposal

    def save_proposal(self, proposal: RosterProposalRow) -> RosterProposalRow:
        self._session.commit()
        self._session.refresh(proposal)
        return proposal

    def get_proposal(self, proposal_id: str) -> RosterProposalRow | None:
        return self._session.get(RosterProposalRow, proposal_id)

    def list_proposals(self, limit: int = 100) -> list[RosterProposalRow]:
        stmt = select(RosterProposalRow).order_by(RosterProposalRow.created_at.desc()).limit(limit)
        return list(self._session.scalars(stmt))

    def known_slugs(self) -> set[str]:
        """Slugs with any roster entry or any proposal (never re-propose these)."""
        slugs = set(self._session.scalars(select(RosterEntryRow.model_slug)))
        slugs.update(self._session.scalars(select(RosterProposalRow.model_slug)))
        return slugs

    def get_settings(self) -> RosterSettingsRow:
        row = self._session.get(RosterSettingsRow, "default")
        if row is None:
            row = RosterSettingsRow(id="default")
            self._session.add(row)
            self._session.commit()
            self._session.refresh(row)
        return row

    def save_settings(self, row: RosterSettingsRow) -> RosterSettingsRow:
        self._session.commit()
        self._session.refresh(row)
        return row


def _naive_utc(dt: datetime) -> datetime:
    """Convert aware/naive timestamps to naive UTC for safe SQLite comparisons."""
    if dt.tzinfo is None:
        return dt
    return dt.astimezone(UTC).replace(tzinfo=None)


class TestGenerationRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def create(self, row: TestGenerationRow) -> TestGenerationRow:
        self._session.add(row)
        self._session.commit()
        self._session.refresh(row)
        return row

    def get(self, generation_id: str) -> TestGenerationRow | None:
        return self._session.get(TestGenerationRow, generation_id)

    def list_since(self, cutoff_utc: datetime, limit: int = 100) -> list[TestGenerationRow]:
        stmt = (
            select(TestGenerationRow)
            .where(TestGenerationRow.created_at >= _naive_utc(cutoff_utc))
            .order_by(TestGenerationRow.created_at.desc())
            .limit(limit)
        )
        return list(self._session.scalars(stmt))

    def mark_running(self, row: TestGenerationRow) -> None:
        row.status = RunStatus.RUNNING
        self._session.commit()

    def mark_completed(
        self,
        row: TestGenerationRow,
        *,
        provider_name: str | None,
        width: int | None,
        height: int | None,
        image_filename: str,
        sha256: str,
        media_type: str | None,
        cost_usd: float | None,
        latency_ms: float | None,
        provider_generation_id: str | None,
        completed_at: datetime,
    ) -> None:
        row.status = RunStatus.COMPLETED
        row.provider_name = provider_name
        row.width = width
        row.height = height
        row.image_filename = image_filename
        row.sha256 = sha256
        row.media_type = media_type
        row.cost_usd = cost_usd
        row.latency_ms = latency_ms
        row.provider_generation_id = provider_generation_id
        row.error = None
        row.completed_at = completed_at
        self._session.commit()

    def mark_failed(self, row: TestGenerationRow, *, error: str, completed_at: datetime) -> None:
        row.status = RunStatus.FAILED
        row.error = error
        row.completed_at = completed_at
        self._session.commit()

    def fail_stale_active(self, *, error: str, completed_at: datetime) -> int:
        stmt = select(TestGenerationRow).where(
            TestGenerationRow.status.in_((RunStatus.QUEUED, RunStatus.RUNNING))
        )
        stale = list(self._session.scalars(stmt))
        for row in stale:
            row.status = RunStatus.FAILED
            row.error = error
            row.completed_at = completed_at
        if stale:
            self._session.commit()
        return len(stale)

    def delete_row(self, row: TestGenerationRow) -> None:
        self._session.delete(row)
        self._session.commit()

    def delete_expired(self, cutoff_utc: datetime) -> tuple[int, list[str]]:
        stmt = select(TestGenerationRow).where(
            TestGenerationRow.created_at < _naive_utc(cutoff_utc)
        )
        expired = list(self._session.scalars(stmt))
        if not expired:
            return 0, []
        filenames = list({row.image_filename for row in expired if row.image_filename})
        for row in expired:
            self._session.delete(row)
        self._session.commit()
        return len(expired), filenames

    def count_by_filename(self, filename: str) -> int:
        stmt = select(func.count()).select_from(TestGenerationRow).where(
            TestGenerationRow.image_filename == filename
        )
        return int(self._session.scalar(stmt) or 0)

    def latest_by_filename(self, filename: str) -> TestGenerationRow | None:
        stmt = (
            select(TestGenerationRow)
            .where(TestGenerationRow.image_filename == filename)
            .order_by(TestGenerationRow.created_at.desc())
            .limit(1)
        )
        return self._session.scalar(stmt)

    def historical_cost_stats(
        self, model_slug: str, quality: str | None = None
    ) -> tuple[float, float, float, int, bool] | None:
        """Return (avg, min, max, count, matched_quality) from local observed costs."""
        if quality is not None:
            q_stmt = select(TestGenerationRow.cost_usd).where(
                TestGenerationRow.model_slug == model_slug,
                TestGenerationRow.quality == quality,
                TestGenerationRow.status == RunStatus.COMPLETED,
                TestGenerationRow.cost_usd.is_not(None),
            )
            q_costs = [float(c) for c in self._session.scalars(q_stmt) if c is not None]
            if q_costs:
                return (
                    sum(q_costs) / len(q_costs),
                    min(q_costs),
                    max(q_costs),
                    len(q_costs),
                    True,
                )

        test_stmt = select(TestGenerationRow.cost_usd).where(
            TestGenerationRow.model_slug == model_slug,
            TestGenerationRow.status == RunStatus.COMPLETED,
            TestGenerationRow.cost_usd.is_not(None),
        )
        eval_stmt = select(GenerationRow.cost_usd).where(
            GenerationRow.model_slug == model_slug,
            GenerationRow.cost_usd > 0,
        )
        costs = [float(c) for c in self._session.scalars(test_stmt) if c is not None]
        costs.extend(float(c) for c in self._session.scalars(eval_stmt) if c is not None)
        if not costs:
            return None
        return sum(costs) / len(costs), min(costs), max(costs), len(costs), False
