"""drop held_out from prompts

Revision ID: 1a0f6daf6acf
Revises: 180ee90a9eaa
Create Date: 2026-12-23

The dev/held-out split was ceremony for a single-user ranking rig:
it never affected statistics. Prompts are just prompts now.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "1a0f6daf6acf"
down_revision: Union[str, Sequence[str], None] = "180ee90a9eaa"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table("prompts") as batch_op:
        batch_op.drop_column("held_out")


def downgrade() -> None:
    """Downgrade schema."""
    op.add_column("prompts", sa.Column("held_out", sa.Boolean(), nullable=True))
