from datetime import datetime
from typing import Optional

from sqlalchemy import TIMESTAMP, DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class ClinicalRecord(Base):
    """Evolución clínica del paciente con hoja de diagnóstico e indicaciones."""

    __tablename__ = "clinical_records"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    patient_id: Mapped[int] = mapped_column(
        ForeignKey("patients.id", ondelete="CASCADE"),
        nullable=False,
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    appointment_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("appointments.id", ondelete="SET NULL"),
        nullable=True,
    )
    visit_date: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )
    # Nomenclatura dental FDI (ej. "11", "46", "18-28")
    tooth_number: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    procedure_performed: Mapped[str] = mapped_column(String(200), nullable=False)
    technical_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Campos orientados al paciente (PDF y WhatsApp wa.me)
    patient_diagnosis: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    care_instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP,
        server_default=func.now(),
        nullable=False,
    )

    # Relaciones
    patient: Mapped["Patient"] = relationship(back_populates="clinical_records")
    user: Mapped["User"] = relationship(back_populates="clinical_records")
    appointment: Mapped[Optional["Appointment"]] = relationship(back_populates="clinical_records")
