"""add prompt sample columns

Revision ID: c4e8a1b2f3d0
Revises: 76634714a45d
Create Date: 2026-12-24

Store one sample thumbnail per prompt directly on prompts so gallery
previews never enter blind-eval queues or affect leaderboard stats.
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c4e8a1b2f3d0"
down_revision: Union[str, Sequence[str], None] = "76634714a45d"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table("prompts") as batch_op:
        batch_op.add_column(sa.Column("sample_image_path", sa.String(), nullable=True))
        batch_op.add_column(sa.Column("sample_model_slug", sa.String(), nullable=True))
        batch_op.add_column(sa.Column("sample_provider_name", sa.String(), nullable=True))
        batch_op.add_column(sa.Column("sample_cost_usd", sa.Float(), nullable=True))
        batch_op.add_column(sa.Column("sample_prompt_version", sa.Integer(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table("prompts") as batch_op:
        batch_op.drop_column("sample_prompt_version")
        batch_op.drop_column("sample_cost_usd")
        batch_op.drop_column("sample_provider_name")
        batch_op.drop_column("sample_model_slug")
        batch_op.drop_column("sample_image_path")
