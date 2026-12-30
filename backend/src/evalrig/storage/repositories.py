"""Repository functions: all SQL lives here; services own transactions."""

from datetime import UTC, datetime

from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, aliased

from evalrig.storage.models import (
    BigLabRow,
    EvalPairRow,
    GenerationRow,
    GenerationRunRow,
    PromptRow,
    RosterEntryRow,
    RosterProposalRow,
    RosterSettingsRow,
    RunStatus,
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

    def list_labs(self) -> list[str]:
        stmt = select(BigLabRow.lab).order_by(BigLabRow.lab)
        return list(self._session.scalars(stmt))

    def add_lab(self, lab: str) -> bool:
        if self._session.get(BigLabRow, lab) is not None:
            return False
        self._session.add(BigLabRow(lab=lab))
        self._session.commit()
        return True

    def remove_lab(self, lab: str) -> bool:
        row = self._session.get(BigLabRow, lab)
        if row is None:
            return False
        self._session.delete(row)
        self._session.commit()
        return True

    def list_entries(self) -> list[RosterEntryRow]:
        stmt = select(RosterEntryRow).order_by(RosterEntryRow.created_at)
        return list(self._session.scalars(stmt))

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
