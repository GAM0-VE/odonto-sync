"""add odontogram_teeth table

Revision ID: e2f4a8c9d105
Revises: d9a3e5c1f402
Create Date: 2026-12-07 12:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Identificadores de revisión utilizados por Alembic
revision: str = 'e2f4a8c9d105'
down_revision: Union[str, Sequence[str], None] = 'd9a3e5c1f402'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Crea la tabla odontogram_teeth para registrar hallazgos FDI por paciente y usuario."""
    op.create_table(
        'odontogram_teeth',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('patient_id', sa.Integer(), nullable=False),
        sa.Column('tooth_number', sa.Integer(), nullable=False),
        sa.Column('tooth_status', sa.String(length=20), server_default='healthy', nullable=False),
        sa.Column('has_crown', sa.Boolean(), server_default=sa.text('0'), nullable=False),
        sa.Column('has_endodontics', sa.Boolean(), server_default=sa.text('0'), nullable=False),
        sa.Column('surfaces', sa.JSON(), nullable=False),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], name='fk_odontogram_teeth_user_id', ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['patient_id'], ['patients.id'], name='fk_odontogram_teeth_patient_id', ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id', 'patient_id', 'tooth_number', name='uq_odontogram_user_patient_tooth'),
    )
    op.create_index('ix_odontogram_teeth_user_id', 'odontogram_teeth', ['user_id'], unique=False)
    op.create_index('ix_odontogram_teeth_patient_id', 'odontogram_teeth', ['patient_id'], unique=False)


def downgrade() -> None:
    """Elimina en orden inverso restricciones, índices y tabla odontogram_teeth."""
    op.drop_constraint('fk_odontogram_teeth_patient_id', 'odontogram_teeth', type_='foreignkey')
    op.drop_constraint('fk_odontogram_teeth_user_id', 'odontogram_teeth', type_='foreignkey')
    op.drop_constraint('uq_odontogram_user_patient_tooth', 'odontogram_teeth', type_='unique')
    op.drop_index('ix_odontogram_teeth_patient_id', table_name='odontogram_teeth')
    op.drop_index('ix_odontogram_teeth_user_id', table_name='odontogram_teeth')
    op.drop_table('odontogram_teeth')
