from datetime import datetime, timedelta, timezone

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.appointment import AppointmentStatus

MAX_APPOINTMENT_DURATION = timedelta(hours=12)


def normalize_naive_datetime(value: datetime | None) -> datetime | None:
    """Normaliza datetimes con zona horaria a UTC naive para MySQL DATETIME."""
    if value is None:
        return None
    if value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


class AppointmentPatientSummary(BaseModel):
    """Resumen del paciente asociado a una cita con indicador de alertas médicas."""

    id: int
    document_id: str
    first_name: str
    last_name: str
    phone: str
    email: str | None = None
    has_medical_alerts: bool = False


class AppointmentCreate(BaseModel):
    """Esquema de entrada para agendar una nueva cita odontológica."""

    patient_id: int
    start_time: datetime
    end_time: datetime
    reason: str = Field(..., min_length=2, max_length=255)
    status: AppointmentStatus = AppointmentStatus.SCHEDULED

    @field_validator("start_time", "end_time")
    @classmethod
    def validate_datetime_naive(cls, value: datetime) -> datetime:
        return normalize_naive_datetime(value)

    @model_validator(mode="after")
    def validate_time_range(self):
        if self.end_time <= self.start_time:
            raise ValueError("La hora de fin debe ser posterior a la hora de inicio.")
        if (self.end_time - self.start_time) > MAX_APPOINTMENT_DURATION:
            raise ValueError("La duración de la cita no puede superar las 12 horas.")
        return self


class AppointmentUpdate(BaseModel):
    """Esquema de actualización parcial de una cita existente."""

    start_time: datetime | None = None
    end_time: datetime | None = None
    reason: str | None = Field(default=None, min_length=2, max_length=255)
    status: AppointmentStatus | None = None

    @field_validator("start_time", "end_time")
    @classmethod
    def validate_datetime_naive(cls, value: datetime | None) -> datetime | None:
        return normalize_naive_datetime(value)


class AppointmentStatusUpdate(BaseModel):
    """Esquema para cambiar únicamente el estado de una cita."""

    status: AppointmentStatus


class AppointmentResponse(BaseModel):
    """Esquema de respuesta completo de una cita con datos resumidos del paciente."""

    id: int
    patient_id: int
    user_id: int
    start_time: datetime
    end_time: datetime
    reason: str
    status: AppointmentStatus
    google_event_id: str | None = None
    reminder_sent: bool
    reminder_sent_at: datetime | None = None
    created_at: datetime
    patient: AppointmentPatientSummary | None = None
    has_clinical_record: bool = False

    model_config = ConfigDict(from_attributes=True)


class AppointmentWhatsAppReminderResponse(BaseModel):
    """Esquema de respuesta con el recordatorio de cita y el enlace wa.me."""

    phone: str
    message: str
    whatsapp_url: str
