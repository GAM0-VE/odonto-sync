from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ClinicalRecordCreate(BaseModel):
    """Esquema de entrada para registrar una nueva evolución clínica."""

    patient_id: int
    appointment_id: int | None = None
    visit_date: datetime | None = None
    tooth_number: str | None = Field(default=None, max_length=20)
    procedure_performed: str = Field(..., min_length=2, max_length=200)
    technical_notes: str | None = None
    patient_diagnosis: str | None = None
    care_instructions: str | None = None


class ClinicalRecordUpdate(BaseModel):
    """Esquema de actualización parcial de una evolución clínica."""

    visit_date: datetime | None = None
    tooth_number: str | None = Field(default=None, max_length=20)
    procedure_performed: str | None = Field(default=None, min_length=2, max_length=200)
    technical_notes: str | None = None
    patient_diagnosis: str | None = None
    care_instructions: str | None = None


class ClinicalRecordResponse(BaseModel):
    """Esquema completo de respuesta de una evolución clínica."""

    id: int
    patient_id: int
    user_id: int
    appointment_id: int | None = None
    visit_date: datetime
    tooth_number: str | None = None
    procedure_performed: str
    technical_notes: str | None = None
    patient_diagnosis: str | None = None
    care_instructions: str | None = None
    created_at: datetime
    doctor_name: str | None = None

    model_config = ConfigDict(from_attributes=True)


class WhatsAppLinkResponse(BaseModel):
    """Esquema de salida con el mensaje preparado y el enlace directo wa.me."""

    phone: str
    message: str
    whatsapp_url: str
