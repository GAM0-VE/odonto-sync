from datetime import datetime
from urllib.parse import quote

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.appointment import Appointment, AppointmentStatus
from app.models.patient import Patient
from app.models.user import User
from app.schemas.appointment import (
    MAX_APPOINTMENT_DURATION,
    AppointmentPatientSummary,
    AppointmentResponse,
)

# Estados que no bloquean la agenda del odontólogo
INACTIVE_APPOINTMENT_STATUSES = {
    AppointmentStatus.CANCELLED,
    AppointmentStatus.NO_SHOW,
}


def validate_appointment_time_range(
    start_time: datetime,
    end_time: datetime,
) -> None:
    """Valida que el rango horario sea coherente y no exceda la duración máxima."""
    if end_time <= start_time:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La hora de fin debe ser posterior a la hora de inicio.",
        )
    if (end_time - start_time) > MAX_APPOINTMENT_DURATION:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La duración de la cita no puede superar las 12 horas.",
        )


def check_appointment_overlap(
    db: Session,
    user_id: int,
    start_time: datetime,
    end_time: datetime,
    exclude_appointment_id: int | None = None,
) -> None:
    """Verifica que el odontólogo no tenga otra cita activa solapada en el mismo rango."""
    query = db.query(Appointment).filter(
        Appointment.user_id == user_id,
        Appointment.status.notin_(list(INACTIVE_APPOINTMENT_STATUSES)),
        Appointment.start_time < end_time,
        Appointment.end_time > start_time,
    )

    if exclude_appointment_id is not None:
        query = query.filter(Appointment.id != exclude_appointment_id)

    conflict = query.order_by(Appointment.start_time.asc()).first()
    if conflict is not None:
        conflict_start = conflict.start_time.strftime("%H:%M")
        conflict_end = conflict.end_time.strftime("%H:%M")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"El horario se solapa con una cita existente de "
                f"{conflict_start} a {conflict_end}"
            ),
        )


def _has_medical_alerts(patient: Patient) -> bool:
    """Determina si el paciente posee alertas clínicas activas en su anamnesis."""
    anamnesis = patient.anamnesis
    if anamnesis is None:
        return False

    has_allergies = bool(anamnesis.allergies and anamnesis.allergies.strip())
    has_chronic = bool(
        anamnesis.chronic_conditions and anamnesis.chronic_conditions.strip()
    )
    return (
        has_allergies
        or has_chronic
        or bool(anamnesis.takes_anticoagulants)
        or bool(anamnesis.is_pregnant)
    )


def serialize_appointment(appointment: Appointment) -> AppointmentResponse:
    """Construye AppointmentResponse con resumen del paciente y estado de evolución clínica."""
    patient_summary = None
    if appointment.patient is not None:
        patient = appointment.patient
        patient_summary = AppointmentPatientSummary(
            id=patient.id,
            document_id=patient.document_id,
            first_name=patient.first_name,
            last_name=patient.last_name,
            phone=patient.phone,
            email=patient.email,
            has_medical_alerts=_has_medical_alerts(patient),
        )

    return AppointmentResponse(
        id=appointment.id,
        patient_id=appointment.patient_id,
        user_id=appointment.user_id,
        start_time=appointment.start_time,
        end_time=appointment.end_time,
        reason=appointment.reason,
        status=appointment.status,
        google_event_id=appointment.google_event_id,
        reminder_sent=appointment.reminder_sent,
        reminder_sent_at=appointment.reminder_sent_at,
        created_at=appointment.created_at,
        patient=patient_summary,
        has_clinical_record=bool(appointment.clinical_records),
    )


def build_whatsapp_appointment_reminder(
    appointment: Appointment,
    patient: Patient,
    doctor: User,
) -> dict[str, str]:
    """Genera el recordatorio amable de cita en español y el enlace directo wa.me."""
    clinic_name = doctor.clinic_name or "Consultorio Odontológico"
    doctor_label = f"Dr(a). {doctor.full_name}"
    date_str = appointment.start_time.strftime("%d/%m/%Y")
    time_str = appointment.start_time.strftime("%H:%M")

    message = (
        f"Hola {patient.first_name}, te saluda {doctor_label} de {clinic_name}. "
        f"Te recordamos tu cita odontológica programada para el *{date_str}* "
        f"a las *{time_str}*.\n\n"
        f"*Motivo:* {appointment.reason}\n\n"
        "Por favor, confírmanos tu asistencia respondiendo a este mensaje. "
        "¡Te esperamos!"
    )

    phone_digits = "".join(ch for ch in (patient.phone or "") if ch.isdigit())
    whatsapp_url = f"https://wa.me/{phone_digits}?text={quote(message)}"

    return {
        "phone": phone_digits,
        "message": message,
        "whatsapp_url": whatsapp_url,
    }
