import re
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator


def _normalize_document_id(value: str) -> str:
    """Limpia espacios, pasa a mayúsculas y valida el formato estricto del documento."""
    cleaned = value.strip().upper()
    if not re.fullmatch(r"(?:V|E)-\d{6,9}|P-[A-Z0-9]{5,15}", cleaned):
        raise ValueError(
            "Formato de documento inválido. Usa V-12345678, E-12345678 (6 a 9 dígitos) o P-AB123456 (5 a 15 caracteres alfanuméricos)."
        )
    return cleaned


def _normalize_phone(value: str) -> str:
    """Deja únicamente dígitos (con código de país) para compatibilidad con wa.me."""
    digits = re.sub(r"\D", "", value)
    if not 7 <= len(digits) <= 20:
        raise ValueError("El teléfono debe contener entre 7 y 20 dígitos.")
    return digits


def _normalize_optional_text(value: str | None) -> str | None:
    """Recorta espacios sobrantes y convierte cadenas vacías en None."""
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError("El campo debe ser una cadena de texto.")
    cleaned = value.strip()
    return cleaned or None


class AnamnesisBase(BaseModel):
    """Campos clínicos base del historial médico general (anamnesis)."""

    allergies: str | None = None
    chronic_conditions: str | None = None
    current_medications: str | None = None
    takes_anticoagulants: bool = False
    is_pregnant: bool = False
    medical_notes: str | None = None


class AnamnesisUpsert(AnamnesisBase):
    """Esquema para crear o actualizar la anamnesis del paciente."""

    pass


class AnamnesisResponse(AnamnesisBase):
    """Esquema de respuesta de anamnesis con indicador calculado de alertas médicas."""

    id: int
    patient_id: int
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @computed_field
    @property
    def has_medical_alerts(self) -> bool:
        """Indica si el paciente tiene alguna alerta médica relevante para la atención."""
        has_allergies = bool(self.allergies and self.allergies.strip())
        has_chronic = bool(self.chronic_conditions and self.chronic_conditions.strip())
        return (
            has_allergies
            or has_chronic
            or self.takes_anticoagulants
            or self.is_pregnant
        )


class PatientCreate(BaseModel):
    """Esquema de entrada para registrar un paciente junto con su anamnesis inicial."""

    document_id: str
    first_name: str = Field(..., min_length=1, max_length=80)
    last_name: str = Field(..., min_length=1, max_length=80)
    birth_date: date | None = None
    phone: str
    email: EmailStr | None = None
    address: str | None = Field(default=None, max_length=255)
    consultation_reason: str | None = None
    anamnesis: AnamnesisUpsert | None = None

    @field_validator("consultation_reason", mode="before")
    @classmethod
    def validate_consultation_reason(cls, value: str | None) -> str | None:
        return _normalize_optional_text(value)

    @field_validator("document_id", mode="before")
    @classmethod
    def validate_document_id(cls, value: str) -> str:
        if not isinstance(value, str):
            raise ValueError("El documento de identidad debe ser una cadena de texto.")
        return _normalize_document_id(value)

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        if not isinstance(value, str):
            raise ValueError("El teléfono debe ser una cadena de texto.")
        return _normalize_phone(value)


class PatientUpdate(BaseModel):
    """Esquema de actualización parcial de datos demográficos del paciente."""

    document_id: str | None = None
    first_name: str | None = Field(default=None, min_length=1, max_length=80)
    last_name: str | None = Field(default=None, min_length=1, max_length=80)
    birth_date: date | None = None
    phone: str | None = None
    email: EmailStr | None = None
    address: str | None = Field(default=None, max_length=255)
    consultation_reason: str | None = None
    is_active: bool | None = None

    @field_validator("consultation_reason", mode="before")
    @classmethod
    def validate_consultation_reason(cls, value: str | None) -> str | None:
        return _normalize_optional_text(value)

    @field_validator("document_id", mode="before")
    @classmethod
    def validate_document_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError("El documento de identidad debe ser una cadena de texto.")
        return _normalize_document_id(value)

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError("El teléfono debe ser una cadena de texto.")
        return _normalize_phone(value)


class PatientResponse(BaseModel):
    """Esquema completo de respuesta de un paciente con su anamnesis asociada."""

    id: int
    document_id: str
    first_name: str
    last_name: str
    birth_date: date | None = None
    phone: str
    email: EmailStr | None = None
    address: str | None = None
    consultation_reason: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime
    anamnesis: AnamnesisResponse | None = None

    model_config = ConfigDict(from_attributes=True)


class PatientListResponse(BaseModel):
    """Esquema paginado para el listado de pacientes."""

    total: int
    items: list[PatientResponse]
