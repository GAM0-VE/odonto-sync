from datetime import datetime
from typing import Optional

from sqlalchemy import TIMESTAMP, DateTime, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class User(Base):
    """Modelo del odontólogo administrador (login único y credenciales Google Calendar)."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(150), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    specialty: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    clinic_name: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    clinic_phone: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    clinic_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    clinic_address: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    # Almacena únicamente el nombre de archivo seguro dentro del directorio de logos
    clinic_logo_path: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    license_label: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    license_number: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    currency_symbol: Mapped[str] = mapped_column(
        String(10),
        default="$",
        server_default="$",
        nullable=False,
    )

    # Tokens OAuth 2.0 para sincronización con Google Calendar API
    google_access_token: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    google_refresh_token: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    google_token_expiry: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP,
        server_default=func.now(),
        nullable=False,
    )

    # Relaciones inversas
    patients: Mapped[list["Patient"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    appointments: Mapped[list["Appointment"]] = relationship(back_populates="user")
    clinical_records: Mapped[list["ClinicalRecord"]] = relationship(back_populates="user")
    clinical_documents: Mapped[list["ClinicalDocument"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    odontogram_teeth: Mapped[list["OdontogramTooth"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    instruction_templates: Mapped[list["InstructionTemplate"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    google_token: Mapped[Optional["GoogleCalendarToken"]] = relationship(
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
