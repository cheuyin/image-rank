"""add roster tables

Revision ID: 76634714a45d
Revises: 1a0f6daf6acf
Create Date: 2026-12-24

Roster league (entries), big-lab watchlist, and the suggestions inbox.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "76634714a45d"
down_revision: Union[str, Sequence[str], None] = "1a0f6daf6acf"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "big_labs",
        sa.Column("lab", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("lab"),
    )
    op.create_table(
        "roster_entries",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("model_slug", sa.String(), nullable=False),
        sa.Column("lab", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("seated_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("model_slug"),
    )
    op.create_table(
        "roster_proposals",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("kind", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("model_slug", sa.String(), nullable=False),
        sa.Column("lab", sa.String(), nullable=False),
        sa.Column("payload_json", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("decided_at", sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table("roster_proposals")
    op.drop_table("roster_entries")
    op.drop_table("big_labs")
