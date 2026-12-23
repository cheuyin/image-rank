"""drop seed_used from generations

Revision ID: 9a0d74db541c
Revises: ca0379896c95
Create Date: 2026-12-23 13:38:54.015447

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "9a0d74db541c"
down_revision: Union[str, Sequence[str], None] = "ca0379896c95"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.drop_column("generations", "seed_used")


def downgrade() -> None:
    """Downgrade schema."""
    op.add_column("generations", sa.Column("seed_used", sa.Integer(), nullable=True))
