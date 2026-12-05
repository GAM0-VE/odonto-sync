"""add patient user_id isolation and composite unique constraint

Revision ID: b4a1c9e8d201
Revises: 71a2dbeb68d3
Create Date: 2026-12-05 03:35:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Identificadores de revisión utilizados por Alembic
revision: str = 'b4a1c9e8d201'
down_revision: Union[str, Sequence[str], None] = '71a2dbeb68d3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Agrega user_id a patients de forma segura para datos existentes y reemplaza el índice único."""
    # 1. Agregar user_id nullable temporalmente para no romper filas existentes
    op.add_column('patients', sa.Column('user_id', sa.Integer(), nullable=True))

    # 2. Asignar filas existentes al primer odontólogo registrado (si existe)
    connection = op.get_bind()
    first_user_id = connection.execute(sa.text('SELECT MIN(id) FROM users')).scalar()

    if first_user_id is not None:
        connection.execute(
            sa.text('UPDATE patients SET user_id = :uid WHERE user_id IS NULL'),
            {'uid': first_user_id},
        )
    else:
        # Si no existe ningún usuario aún, limpiar posibles filas huérfanas antes de NOT NULL
        connection.execute(sa.text('DELETE FROM patients WHERE user_id IS NULL'))

    # 3. Alterar a NOT NULL, crear índice y FK hacia users.id
    op.alter_column(
        'patients',
        'user_id',
        existing_type=sa.Integer(),
        nullable=False,
    )
    op.create_index(op.f('ix_patients_user_id'), 'patients', ['user_id'], unique=False)
    op.create_foreign_key(
        'fk_patients_user_id_users',
        'patients',
        'users',
        ['user_id'],
        ['id'],
        ondelete='CASCADE',
    )

    # 4. Reemplazar el índice único global de document_id por restricción compuesta (user_id, document_id)
    op.drop_index(op.f('ix_patients_document_id'), table_name='patients')
    op.create_index(op.f('ix_patients_document_id'), 'patients', ['document_id'], unique=False)
    op.create_unique_constraint(
        'uq_patients_user_document_id',
        'patients',
        ['user_id', 'document_id'],
    )


def downgrade() -> None:
    """Revierte el aislamiento por user_id en la tabla patients."""
    op.drop_constraint('uq_patients_user_document_id', 'patients', type_='unique')
    op.drop_index(op.f('ix_patients_document_id'), table_name='patients')
    op.create_index(op.f('ix_patients_document_id'), 'patients', ['document_id'], unique=True)
    op.drop_constraint('fk_patients_user_id_users', 'patients', type_='foreignkey')
    op.drop_index(op.f('ix_patients_user_id'), table_name='patients')
    op.drop_column('patients', 'user_id')
