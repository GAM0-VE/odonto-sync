"""add clinic profile fields to users and clinical_documents table

Revision ID: d9a3e5c1f402
Revises: c7e4f2a9b103
Create Date: 2026-12-06 23:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Identificadores de revisión utilizados por Alembic
revision: str = 'd9a3e5c1f402'
down_revision: Union[str, Sequence[str], None] = 'c7e4f2a9b103'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Agrega identidad de consultorio a users y crea la tabla clinical_documents."""
    # 1. Columnas opcionales de identidad clínica en users
    op.add_column('users', sa.Column('clinic_phone', sa.String(length=40), nullable=True))
    op.add_column('users', sa.Column('clinic_email', sa.String(length=255), nullable=True))
    op.add_column('users', sa.Column('clinic_address', sa.String(length=255), nullable=True))
    op.add_column('users', sa.Column('clinic_logo_path', sa.String(length=255), nullable=True))
    op.add_column('users', sa.Column('license_label', sa.String(length=60), nullable=True))
    op.add_column('users', sa.Column('license_number', sa.String(length=80), nullable=True))

    # 2. currency_symbol NOT NULL seguro en 3 pasos para compatibilidad con filas existentes en MySQL 8
    op.add_column(
        'users',
        sa.Column('currency_symbol', sa.String(length=10), nullable=True, server_default='$'),
    )
    op.execute(
        sa.text("UPDATE users SET currency_symbol = '$' WHERE currency_symbol IS NULL OR currency_symbol = ''")
    )
    op.alter_column(
        'users',
        'currency_symbol',
        existing_type=sa.String(length=10),
        existing_nullable=True,
        nullable=False,
        existing_server_default='$',
    )

    # 3. Tabla de documentos clínicos (recetas y consentimientos)
    op.create_table(
        'clinical_documents',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('patient_id', sa.Integer(), nullable=False),
        sa.Column('doc_type', sa.String(length=30), nullable=False),
        sa.Column('title', sa.String(length=180), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], name='fk_clinical_documents_user_id', ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['patient_id'], ['patients.id'], name='fk_clinical_documents_patient_id', ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_clinical_documents_user_id', 'clinical_documents', ['user_id'], unique=False)
    op.create_index('ix_clinical_documents_patient_id', 'clinical_documents', ['patient_id'], unique=False)


def downgrade() -> None:
    """Revierte en orden inverso la tabla clinical_documents y las columnas de perfil."""
    op.drop_index('ix_clinical_documents_patient_id', table_name='clinical_documents')
    op.drop_index('ix_clinical_documents_user_id', table_name='clinical_documents')
    op.drop_table('clinical_documents')

    op.drop_column('users', 'currency_symbol')
    op.drop_column('users', 'license_number')
    op.drop_column('users', 'license_label')
    op.drop_column('users', 'clinic_logo_path')
    op.drop_column('users', 'clinic_address')
    op.drop_column('users', 'clinic_email')
    op.drop_column('users', 'clinic_phone')
