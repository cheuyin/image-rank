"""add test_generations table

Revision ID: e7b1c4f9a2d3
Revises: d9a2f4e1c8b0
Create Date: 2026-12-31

Store ad-hoc Generate page images outside generations/eval_pairs so direct
testing never affects blind-eval queues or leaderboard statistics.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "e7b1c4f9a2d3"
down_revision: str | Sequence[str] | None = "d9a2f4e1c8b0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "test_generations",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("model_slug", sa.String(), nullable=False),
        sa.Column("provider_name", sa.String(), nullable=True),
        sa.Column("provider_slug", sa.String(), nullable=True),
        sa.Column("prompt_text", sa.Text(), nullable=False),
        sa.Column("aspect_ratio", sa.String(), nullable=True),
        sa.Column("resolution", sa.String(), nullable=True),
        sa.Column("quality", sa.String(), nullable=True),
        sa.Column("status", sa.String(length=9), nullable=False),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("width", sa.Integer(), nullable=True),
        sa.Column("height", sa.Integer(), nullable=True),
        sa.Column("image_filename", sa.String(), nullable=True),
        sa.Column("sha256", sa.String(), nullable=True),
        sa.Column("media_type", sa.String(), nullable=True),
        sa.Column("estimated_cost_usd", sa.Float(), nullable=True),
        sa.Column("cost_usd", sa.Float(), nullable=True),
        sa.Column("latency_ms", sa.Float(), nullable=True),
        sa.Column("provider_generation_id", sa.String(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_test_generations_model_slug", "test_generations", ["model_slug"])
    op.create_index("ix_test_generations_created_at", "test_generations", ["created_at"])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("ix_test_generations_created_at", table_name="test_generations")
    op.drop_index("ix_test_generations_model_slug", table_name="test_generations")
    op.drop_table("test_generations")
