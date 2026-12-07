"""add patient consultation_reason column

Revision ID: c7e4f2a9b103
Revises: b4a1c9e8d201
Create Date: 2026-12-06 21:55:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Identificadores de revisión utilizados por Alembic
revision: str = 'c7e4f2a9b103'
down_revision: Union[str, Sequence[str], None] = 'b4a1c9e8d201'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Agrega la columna consultation_reason a la tabla patients."""
    op.add_column(
        'patients',
        sa.Column('consultation_reason', sa.Text(), nullable=True),
    )


def downgrade() -> None:
    """Elimina la columna consultation_reason de la tabla patients."""
    op.drop_column('patients', 'consultation_reason')
