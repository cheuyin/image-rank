"""Database tables. Generation/vote rows are frozen snapshots: prompt text,
dimensions and cost are copied at creation time and never
rewritten afterwards (the reproducibility contract)."""

import uuid
from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import (
    JSON,
    Boolean,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    pass


class RunStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"


class VoteKind(StrEnum):
    A = "a"
    B = "b"
    TIE = "tie"
    BOTH_BAD = "both_bad"
    VOID = "void"


class PromptRow(Base):
    __tablename__ = "prompts"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    label: Mapped[str] = mapped_column(String, nullable=False)
    tag: Mapped[str | None] = mapped_column(String, nullable=True)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    sample_image_path: Mapped[str | None] = mapped_column(String, nullable=True)
    sample_model_slug: Mapped[str | None] = mapped_column(String, nullable=True)
    sample_provider_name: Mapped[str | None] = mapped_column(String, nullable=True)
    sample_cost_usd: Mapped[float | None] = mapped_column(Float, nullable=True)
    sample_prompt_version: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(default=_now, nullable=False)


class GenerationRunRow(Base):
    __tablename__ = "generation_runs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    prompt_id: Mapped[str | None] = mapped_column(ForeignKey("prompts.id"), nullable=True)
    prompt_text: Mapped[str] = mapped_column(Text, nullable=False)
    aspect_ratio: Mapped[str] = mapped_column(String, nullable=False)
    resolution: Mapped[str] = mapped_column(String, nullable=False)
    # {"model_slugs": [...], "count": int}
    params_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    status: Mapped[RunStatus] = mapped_column(
        Enum(RunStatus, native_enum=False), default=RunStatus.QUEUED, nullable=False
    )
    total_cost_usd: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(default=_now, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(nullable=True)

    generations: Mapped[list["GenerationRow"]] = relationship(
        back_populates="run", cascade="all, delete-orphan"
    )


class GenerationRow(Base):
    __tablename__ = "generations"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    run_id: Mapped[str] = mapped_column(ForeignKey("generation_runs.id"), nullable=False)
    model_slug: Mapped[str] = mapped_column(String, nullable=False)
    provider_name: Mapped[str | None] = mapped_column(String, nullable=True)
    prompt_text: Mapped[str] = mapped_column(Text, nullable=False)
    aspect_ratio: Mapped[str | None] = mapped_column(String, nullable=True)
    resolution: Mapped[str | None] = mapped_column(String, nullable=True)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    image_path: Mapped[str] = mapped_column(String, nullable=False)
    sha256: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    media_type: Mapped[str | None] = mapped_column(String, nullable=True)
    cost_usd: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    latency_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    provider_generation_id: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(default=_now, nullable=False)

    run: Mapped[GenerationRunRow] = relationship(back_populates="generations")


class EvalPairRow(Base):
    __tablename__ = "eval_pairs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    generation_a_id: Mapped[str] = mapped_column(ForeignKey("generations.id"), nullable=False)
    generation_b_id: Mapped[str] = mapped_column(ForeignKey("generations.id"), nullable=False)
    # Which generation is presented left (randomized at creation).
    left_generation_id: Mapped[str] = mapped_column(ForeignKey("generations.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=_now, nullable=False)

    vote: Mapped["VoteRow | None"] = relationship(back_populates="pair", uselist=False)


class RosterStatus(StrEnum):
    ACTIVE = "active"
    CHALLENGER = "challenger"
    RETIRED = "retired"
    ARCHIVED = "archived"


class ProposalKind(StrEnum):
    CANDIDATE = "candidate"
    PROMOTION = "promotion"
    RETIRE = "retire"


class ProposalStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    DISMISSED = "dismissed"
    COMPLETED = "completed"


class RosterSettingsRow(Base):
    """Singleton row persisting editable roster size and suggestion filters."""

    __tablename__ = "roster_settings"

    id: Mapped[str] = mapped_column(String, primary_key=True, default="default")
    target_size: Mapped[int] = mapped_column(Integer, default=9, nullable=False)
    require_2k: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    max_price_usd: Mapped[float | None] = mapped_column(Float, default=0.03, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(default=_now, onupdate=_now, nullable=False)


class RosterEntryRow(Base):
    """One model in (or formerly in) the ranked league."""

    __tablename__ = "roster_entries"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    model_slug: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    lab: Mapped[str] = mapped_column(String, nullable=False)
    status: Mapped[RosterStatus] = mapped_column(
        Enum(RosterStatus, native_enum=False), nullable=False
    )
    seated_at: Mapped[datetime | None] = mapped_column(nullable=True)
    created_at: Mapped[datetime] = mapped_column(default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(default=_now, onupdate=_now, nullable=False)


class RosterProposalRow(Base):
    """Inbox item: a candidate awaiting approval, or a logged system event."""

    __tablename__ = "roster_proposals"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    kind: Mapped[ProposalKind] = mapped_column(
        Enum(ProposalKind, native_enum=False), nullable=False
    )
    status: Mapped[ProposalStatus] = mapped_column(
        Enum(ProposalStatus, native_enum=False), nullable=False
    )
    model_slug: Mapped[str] = mapped_column(String, nullable=False)
    lab: Mapped[str] = mapped_column(String, nullable=False)
    payload_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=_now, nullable=False)
    decided_at: Mapped[datetime | None] = mapped_column(nullable=True)


class VoteRow(Base):
    __tablename__ = "votes"
    __table_args__ = (UniqueConstraint("pair_id", name="uq_votes_pair_id"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    pair_id: Mapped[str] = mapped_column(ForeignKey("eval_pairs.id"), unique=True, nullable=False)
    vote: Mapped[VoteKind] = mapped_column(Enum(VoteKind, native_enum=False), nullable=False)
    reason_codes: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    note: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(default=_now, onupdate=_now, nullable=False)

    pair: Mapped[EvalPairRow] = relationship(back_populates="vote")


class TestGenerationRow(Base):
    """Ad-hoc test image generated directly from the Generate page.

    Kept separate from generations/eval_pairs so direct testing never affects
    blind-eval queues, leaderboard stats, or content-hash uniqueness.
    """

    __tablename__ = "test_generations"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    model_slug: Mapped[str] = mapped_column(String, nullable=False, index=True)
    provider_name: Mapped[str | None] = mapped_column(String, nullable=True)
    provider_slug: Mapped[str | None] = mapped_column(String, nullable=True)
    prompt_text: Mapped[str] = mapped_column(Text, nullable=False)
    aspect_ratio: Mapped[str | None] = mapped_column(String, nullable=True)
    resolution: Mapped[str | None] = mapped_column(String, nullable=True)
    quality: Mapped[str | None] = mapped_column(String, nullable=True)
    status: Mapped[RunStatus] = mapped_column(
        Enum(RunStatus, native_enum=False), default=RunStatus.QUEUED, nullable=False
    )
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    image_filename: Mapped[str | None] = mapped_column(String, nullable=True)
    sha256: Mapped[str | None] = mapped_column(String, nullable=True)
    media_type: Mapped[str | None] = mapped_column(String, nullable=True)
    estimated_cost_usd: Mapped[float | None] = mapped_column(Float, nullable=True)
    cost_usd: Mapped[float | None] = mapped_column(Float, nullable=True)
    latency_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    provider_generation_id: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(default=_now, nullable=False, index=True)
    completed_at: Mapped[datetime | None] = mapped_column(nullable=True)
