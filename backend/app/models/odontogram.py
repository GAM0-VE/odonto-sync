from datetime import datetime
from typing import Optional

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class OdontogramTooth(Base):
    """Registro disperso de hallazgos y tratamientos por pieza dental FDI (dentición adulta)."""

    __tablename__ = "odontogram_teeth"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "patient_id",
            "tooth_number",
            name="uq_odontogram_user_patient_tooth",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    patient_id: Mapped[int] = mapped_column(
        ForeignKey("patients.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    # Numeración FDI adulto: cuadrantes 11-18, 21-28, 31-38, 41-48
    tooth_number: Mapped[int] = mapped_column(Integer, nullable=False)
    # Estado general de la pieza: healthy | missing | extraction
    tooth_status: Mapped[str] = mapped_column(
        String(20),
        default="healthy",
        server_default="healthy",
        nullable=False,
    )
    has_crown: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default=text("0"),
        nullable=False,
    )
    has_endodontics: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default=text("0"),
        nullable=False,
    )
    # Mapa JSON con las 5 caras: occlusal, mesial, distal, vestibular, lingual
    surfaces: Mapped[dict[str, str]] = mapped_column(JSON, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relaciones con el odontólogo propietario y el paciente
    user: Mapped["User"] = relationship(back_populates="odontogram_teeth")
    patient: Mapped["Patient"] = relationship(back_populates="odontogram_teeth")
