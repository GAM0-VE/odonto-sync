from datetime import date, datetime
from typing import Optional

from sqlalchemy import (
    TIMESTAMP,
    Boolean,
    Date,
    ForeignKey,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class Patient(Base):
    """Modelo de pacientes registrados por cada odontólogo."""

    __tablename__ = "patients"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "document_id",
            name="uq_patients_user_document_id",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    document_id: Mapped[str] = mapped_column(String(30), index=True, nullable=False)
    first_name: Mapped[str] = mapped_column(String(80), nullable=False)
    last_name: Mapped[str] = mapped_column(String(80), nullable=False)
    birth_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    # Formato con código de país (ej. 584121234567) para enlaces directos wa.me
    phone: Mapped[str] = mapped_column(String(25), nullable=False)
    email: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    consultation_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        server_default="1",
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP,
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relación con el odontólogo propietario, 1 a 1 con anamnesis y 1 a N con citas/evoluciones
    user: Mapped["User"] = relationship(back_populates="patients")
    anamnesis: Mapped[Optional["Anamnesis"]] = relationship(
        back_populates="patient",
        uselist=False,
        cascade="all, delete-orphan",
    )
    appointments: Mapped[list["Appointment"]] = relationship(
        back_populates="patient",
        cascade="all, delete-orphan",
    )
    clinical_records: Mapped[list["ClinicalRecord"]] = relationship(
        back_populates="patient",
        cascade="all, delete-orphan",
    )
    clinical_documents: Mapped[list["ClinicalDocument"]] = relationship(
        back_populates="patient",
        cascade="all, delete-orphan",
    )
    odontogram_teeth: Mapped[list["OdontogramTooth"]] = relationship(
        back_populates="patient",
        cascade="all, delete-orphan",
    )


class Anamnesis(Base):
    """Historial médico general y alertas clínicas del paciente (relación 1 a 1)."""

    __tablename__ = "anamnesis"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    patient_id: Mapped[int] = mapped_column(
        ForeignKey("patients.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    allergies: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    chronic_conditions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    current_medications: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    takes_anticoagulants: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default="0",
        nullable=False,
    )
    is_pregnant: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default="0",
        nullable=False,
    )
    medical_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relación inversa 1 a 1 con el paciente
    patient: Mapped["Patient"] = relationship(back_populates="anamnesis")
