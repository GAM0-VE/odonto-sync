from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.config import settings
from app.db.database import get_db
from app.models.appointment import Appointment, AppointmentStatus
from app.models.clinical_record import ClinicalRecord
from app.models.patient import Patient
from app.models.user import User
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentResponse,
    AppointmentStatusUpdate,
    AppointmentUpdate,
    AppointmentWhatsAppReminderResponse,
    normalize_naive_datetime,
)
from app.services.appointment_service import (
    INACTIVE_APPOINTMENT_STATUSES,
    build_whatsapp_appointment_reminder,
    check_appointment_overlap,
    serialize_appointment,
    validate_appointment_time_range,
)
from app.services.calendar_ics_service import (
    build_google_calendar_url,
    generate_appointment_ics,
)
from app.services.email_service import (
    is_smtp_configured,
    send_appointment_reminder_email,
)

router = APIRouter(
    prefix="/api/v1/appointments",
    tags=["Appointments"],
)


def _get_owned_appointment_or_404(
    db: Session,
    appointment_id: int,
    user_id: int,
) -> Appointment:
    """Busca una cita por ID verificando que pertenezca al odontólogo autenticado."""
    appointment = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(Patient.anamnesis),
            joinedload(Appointment.clinical_records),
        )
        .filter(
            Appointment.id == appointment_id,
            Appointment.user_id == user_id,
        )
        .first()
    )
    if appointment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cita no encontrada",
        )
    return appointment


@router.post(
    "/",
    response_model=AppointmentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_appointment(
    payload: AppointmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Agenda una nueva cita validando pertenencia del paciente y disponibilidad."""
    patient = (
        db.query(Patient)
        .filter(
            Patient.id == payload.patient_id,
            Patient.user_id == current_user.id,
        )
        .first()
    )
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Paciente no encontrado",
        )
    if not patient.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se puede agendar una cita para un paciente inactivo",
        )

    if payload.status not in INACTIVE_APPOINTMENT_STATUSES:
        check_appointment_overlap(
            db=db,
            user_id=current_user.id,
            start_time=payload.start_time,
            end_time=payload.end_time,
        )

    appointment = Appointment(
        patient_id=payload.patient_id,
        user_id=current_user.id,
        start_time=payload.start_time,
        end_time=payload.end_time,
        reason=payload.reason.strip(),
        status=payload.status,
    )

    db.add(appointment)
    db.commit()

    created = _get_owned_appointment_or_404(db, appointment.id, current_user.id)
    return serialize_appointment(created)


@router.get("/", response_model=list[AppointmentResponse])
def list_appointments(
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    status_filter: AppointmentStatus | None = Query(default=None, alias="status"),
    patient_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista las citas del odontólogo filtradas por rango de fechas, estado o paciente."""
    query = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(Patient.anamnesis),
            joinedload(Appointment.clinical_records),
        )
        .filter(Appointment.user_id == current_user.id)
    )

    norm_start = normalize_naive_datetime(start_date)
    norm_end = normalize_naive_datetime(end_date)

    if norm_start is not None:
        query = query.filter(Appointment.end_time >= norm_start)
    if norm_end is not None:
        query = query.filter(Appointment.start_time <= norm_end)
    if status_filter is not None:
        query = query.filter(Appointment.status == status_filter)
    if patient_id is not None:
        query = query.filter(Appointment.patient_id == patient_id)

    appointments = query.order_by(Appointment.start_time.asc()).all()
    return [serialize_appointment(item) for item in appointments]


@router.get("/patient/{patient_id}", response_model=list[AppointmentResponse])
def list_patient_appointments(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista todas las citas de un paciente propio del odontólogo actual."""
    patient = (
        db.query(Patient)
        .filter(
            Patient.id == patient_id,
            Patient.user_id == current_user.id,
        )
        .first()
    )
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Paciente no encontrado",
        )

    appointments = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(Patient.anamnesis),
            joinedload(Appointment.clinical_records),
        )
        .filter(
            Appointment.patient_id == patient_id,
            Appointment.user_id == current_user.id,
        )
        .order_by(Appointment.start_time.desc())
        .all()
    )
    return [serialize_appointment(item) for item in appointments]


@router.get("/{appointment_id}", response_model=AppointmentResponse)
def get_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Obtiene el detalle de una cita verificando propiedad del odontólogo."""
    appointment = _get_owned_appointment_or_404(db, appointment_id, current_user.id)
    return serialize_appointment(appointment)


@router.patch("/{appointment_id}", response_model=AppointmentResponse)
def update_appointment(
    appointment_id: int,
    payload: AppointmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Actualiza horario, motivo o estado de una cita revalidando solapamientos."""
    appointment = _get_owned_appointment_or_404(db, appointment_id, current_user.id)
    update_data = payload.model_dump(exclude_unset=True)

    new_start = update_data.get("start_time", appointment.start_time)
    new_end = update_data.get("end_time", appointment.end_time)
    new_status = update_data.get("status", appointment.status)

    validate_appointment_time_range(new_start, new_end)

    if new_status not in INACTIVE_APPOINTMENT_STATUSES:
        check_appointment_overlap(
            db=db,
            user_id=current_user.id,
            start_time=new_start,
            end_time=new_end,
            exclude_appointment_id=appointment.id,
        )

    # Si cambia la hora de inicio, se reinicia el estado de recordatorio enviado
    if "start_time" in update_data and new_start != appointment.start_time:
        appointment.reminder_sent = False
        appointment.reminder_sent_at = None

    if "reason" in update_data and isinstance(update_data["reason"], str):
        update_data["reason"] = update_data["reason"].strip()

    for field, value in update_data.items():
        setattr(appointment, field, value)

    db.commit()
    updated = _get_owned_appointment_or_404(db, appointment.id, current_user.id)
    return serialize_appointment(updated)


@router.patch("/{appointment_id}/status", response_model=AppointmentResponse)
def update_appointment_status(
    appointment_id: int,
    payload: AppointmentStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Cambia el estado de la cita y revalida disponibilidad si se reactiva."""
    appointment = _get_owned_appointment_or_404(db, appointment_id, current_user.id)

    if (
        appointment.status in INACTIVE_APPOINTMENT_STATUSES
        and payload.status not in INACTIVE_APPOINTMENT_STATUSES
    ):
        check_appointment_overlap(
            db=db,
            user_id=current_user.id,
            start_time=appointment.start_time,
            end_time=appointment.end_time,
            exclude_appointment_id=appointment.id,
        )

    appointment.status = payload.status
    db.commit()

    updated = _get_owned_appointment_or_404(db, appointment.id, current_user.id)
    return serialize_appointment(updated)


@router.delete("/{appointment_id}")
def delete_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Elimina una cita desvinculando evoluciones clínicas asociadas para proteger el historial."""
    appointment = _get_owned_appointment_or_404(db, appointment_id, current_user.id)

    db.query(ClinicalRecord).filter(
        ClinicalRecord.appointment_id == appointment.id
    ).update({ClinicalRecord.appointment_id: None}, synchronize_session=False)

    db.delete(appointment)
    db.commit()

    return {
        "detail": "Cita eliminada correctamente",
        "appointment_id": appointment_id,
    }


@router.get(
    "/{appointment_id}/whatsapp-reminder",
    response_model=AppointmentWhatsAppReminderResponse,
)
def get_appointment_whatsapp_reminder(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Genera el mensaje recordatorio de la cita y el enlace wa.me para el paciente."""
    appointment = _get_owned_appointment_or_404(db, appointment_id, current_user.id)
    return build_whatsapp_appointment_reminder(
        appointment=appointment,
        patient=appointment.patient,
        doctor=current_user,
    )


@router.get("/{appointment_id}/google-calendar-link")
def get_appointment_google_calendar_link(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Genera un enlace universal de Google Calendar para agregar la cita en un clic."""
    appointment = _get_owned_appointment_or_404(db, appointment_id, current_user.id)
    url = build_google_calendar_url(
        appointment=appointment,
        patient=appointment.patient,
        doctor=current_user,
    )
    return {"google_calendar_url": url}


@router.get(
    "/{appointment_id}/ics",
    response_class=Response,
    responses={
        200: {
            "content": {
                "text/calendar": {
                    "schema": {"type": "string", "format": "binary"}
                }
            }
        }
    },
)
def download_appointment_ics(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Descarga el archivo universal iCalendar (.ics) de una cita individual."""
    appointment = _get_owned_appointment_or_404(db, appointment_id, current_user.id)
    ics_content = generate_appointment_ics(
        appointment=appointment,
        patient=appointment.patient,
        doctor=current_user,
    )
    filename = f"cita_{appointment_id}.ics"

    return Response(
        content=ics_content.encode("utf-8"),
        media_type="text/calendar; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )


@router.post("/{appointment_id}/send-reminder-email")
def send_single_appointment_reminder_email(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Envía manualmente el correo de recordatorio con adjunto .ics al paciente."""
    if not is_smtp_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="El servicio SMTP no está configurado en el servidor.",
        )

    appointment = _get_owned_appointment_or_404(db, appointment_id, current_user.id)
    patient = appointment.patient

    if patient is None or not patient.email or not patient.email.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El paciente no tiene un correo electrónico registrado.",
        )

    sent = send_appointment_reminder_email(appointment, patient, current_user)
    if not sent:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="No se pudo enviar el correo de recordatorio vía SMTP.",
        )

    now_local = datetime.now(ZoneInfo(settings.CLINIC_TIMEZONE)).replace(tzinfo=None)
    appointment.reminder_sent = True
    appointment.reminder_sent_at = now_local
    db.commit()

    updated = _get_owned_appointment_or_404(db, appointment.id, current_user.id)
    return {
        "detail": "Correo de recordatorio enviado correctamente",
        "appointment_id": appointment_id,
        "email": patient.email.strip(),
        "appointment": serialize_appointment(updated),
    }
