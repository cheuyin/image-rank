"""add tag to prompts

Revision ID: d9a2f4e1c8b0
Revises: c4e8a1b2f3d0
Create Date: 2026-12-24

Lightweight organizational tag (e.g. Portrait, Text, Stress) on prompts only
for browsing and filtering the prompt bank. Rankings remain one overall axis.
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d9a2f4e1c8b0"
down_revision: Union[str, Sequence[str], None] = "c4e8a1b2f3d0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table("prompts") as batch_op:
        batch_op.add_column(sa.Column("tag", sa.String(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table("prompts") as batch_op:
        batch_op.drop_column("tag")
