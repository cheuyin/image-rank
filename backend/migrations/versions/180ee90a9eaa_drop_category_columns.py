"""drop category columns

Revision ID: 180ee90a9eaa
Revises: 9a0d74db541c
Create Date: 2026-12-23

Categories were cut from the ranking model: one overall ranking now.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "180ee90a9eaa"
down_revision: Union[str, Sequence[str], None] = "9a0d74db541c"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    for table in ("prompts", "generation_runs", "generations"):
        with op.batch_alter_table(table) as batch_op:
            batch_op.drop_column("category")


def downgrade() -> None:
    """Downgrade schema."""
    for table in ("prompts", "generation_runs", "generations"):
        op.add_column(table, sa.Column("category", sa.String(), nullable=True))
