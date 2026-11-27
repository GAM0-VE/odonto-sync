import hashlib
import hmac
from datetime import datetime, timezone
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

from app.core.config import settings
from app.models.appointment import Appointment, AppointmentStatus
from app.models.patient import Patient
from app.models.user import User


def _escape_ics_text(value: str) -> str:
    """Escapa caracteres especiales según RFC 5545 para propiedades de texto."""
    escaped = value.replace("\\", "\\\\")
    escaped = escaped.replace(";", "\\;")
    escaped = escaped.replace(",", "\\,")
    escaped = escaped.replace("\r\n", "\n").replace("\r", "\n")
    return escaped.replace("\n", "\\n")


def _fold_ics_line(line: str) -> str:
    """Pliega líneas largas a un máximo de 75 octetos UTF-8 según RFC 5545."""
    raw = line.encode("utf-8")
    if len(raw) <= 75:
        return line

    chunks: list[str] = []
    current_bytes = bytearray()
    max_octets = 75

    for ch in line:
        ch_bytes = ch.encode("utf-8")
        if len(current_bytes) + len(ch_bytes) > max_octets:
            chunks.append(current_bytes.decode("utf-8"))
            current_bytes = bytearray(b" " + ch_bytes)
        else:
            current_bytes.extend(ch_bytes)

    if current_bytes:
        chunks.append(current_bytes.decode("utf-8"))

    return "\r\n".join(chunks)


def _to_utc_ics_str(dt: datetime) -> str:
    """Interpreta un datetime naive en CLINIC_TIMEZONE y lo convierte a formato UTC ICS."""
    if dt.tzinfo is None:
        aware = dt.replace(tzinfo=ZoneInfo(settings.CLINIC_TIMEZONE))
    else:
        aware = dt
    return aware.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def generate_calendar_feed_token(user_id: int) -> str:
    """Genera un token HMAC-SHA256 determinista para suscripción al feed .ics."""
    payload = f"ics-feed:{user_id}".encode("utf-8")
    signature = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        payload,
        hashlib.sha256,
    ).hexdigest()[:32]
    return f"{user_id}-{signature}"


def verify_calendar_feed_token(token: str) -> int | None:
    """Valida el token del feed .ics en tiempo constante y devuelve user_id o None."""
    if not token or "-" not in token:
        return None

    parts = token.split("-", 1)
    if len(parts) != 2:
        return None

    raw_user_id, provided_sig = parts
    try:
        user_id = int(raw_user_id)
    except ValueError:
        return None

    if user_id <= 0:
        return None

    expected_token = generate_calendar_feed_token(user_id)
    expected_sig = expected_token.split("-", 1)[1]
    if hmac.compare_digest(provided_sig, expected_sig):
        return user_id
    return None


def build_google_calendar_url(
    appointment: Appointment,
    patient: Patient,
    doctor: User,
) -> str:
    """Construye el enlace universal de Google Calendar sin depender de OAuth."""
    start_utc = _to_utc_ics_str(appointment.start_time)
    end_utc = _to_utc_ics_str(appointment.end_time)
    clinic_name = doctor.clinic_name or "Consultorio Odontológico"

    details = (
        f"Paciente: {patient.first_name} {patient.last_name}\n"
        f"Cédula: {patient.document_id}\n"
        f"Teléfono: {patient.phone}\n"
        f"Motivo: {appointment.reason}\n"
        f"Consultorio: {clinic_name}"
    )

    params = urlencode(
        {
            "action": "TEMPLATE",
            "text": f"Cita: {patient.first_name} {patient.last_name} - {appointment.reason}",
            "dates": f"{start_utc}/{end_utc}",
            "ctz": settings.CLINIC_TIMEZONE,
            "details": details,
            "location": clinic_name,
        }
    )
    return f"https://calendar.google.com/calendar/render?{params}"


def _build_vevent_lines(
    appointment: Appointment,
    patient: Patient | None,
    doctor: User,
) -> list[str]:
    """Construye las líneas RFC 5545 de un VEVENT con alarma 60 minutos antes."""
    now_utc = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    start_utc = _to_utc_ics_str(appointment.start_time)
    end_utc = _to_utc_ics_str(appointment.end_time)
    clinic_name = doctor.clinic_name or "Consultorio Odontológico"

    if patient is not None:
        patient_name = f"{patient.first_name} {patient.last_name}"
        description_raw = (
            f"Paciente: {patient_name}\n"
            f"Cédula: {patient.document_id}\n"
            f"Teléfono: {patient.phone}\n"
            f"Motivo: {appointment.reason}\n"
            f"Consultorio: {clinic_name}"
        )
    else:
        patient_name = f"Paciente #{appointment.patient_id}"
        description_raw = f"Motivo: {appointment.reason}\nConsultorio: {clinic_name}"

    ics_status = (
        "CANCELLED"
        if appointment.status
        in (AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW)
        else "CONFIRMED"
    )

    raw_lines = [
        "BEGIN:VEVENT",
        f"UID:odontosync-appt-{appointment.id}@odontosync",
        f"DTSTAMP:{now_utc}",
        f"DTSTART:{start_utc}",
        f"DTEND:{end_utc}",
        f"SUMMARY:{_escape_ics_text(f'Cita: {patient_name} - {appointment.reason}')}",
        f"DESCRIPTION:{_escape_ics_text(description_raw)}",
        f"LOCATION:{_escape_ics_text(clinic_name)}",
        f"STATUS:{ics_status}",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "TRIGGER:-PT60M",
        f"DESCRIPTION:{_escape_ics_text('Recordatorio de cita odontológica en 1 hora')}",
        "END:VALARM",
        "END:VEVENT",
    ]
    return [_fold_ics_line(line) for line in raw_lines]


def generate_appointment_ics(
    appointment: Appointment,
    patient: Patient,
    doctor: User,
) -> str:
    """Genera un archivo iCalendar (.ics) individual listo para descargar o adjuntar."""
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//OdontoSync//Agenda Clinica//ES",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        *_build_vevent_lines(appointment, patient, doctor),
        "END:VCALENDAR",
    ]
    return "\r\n".join(lines) + "\r\n"


def generate_doctor_feed_ics(
    appointments: list[Appointment],
    doctor: User,
) -> str:
    """Genera el feed iCalendar (.ics) completo con las citas activas del odontólogo."""
    cal_name = f"OdontoSync - {doctor.clinic_name or doctor.full_name}"
    header_lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//OdontoSync//Agenda Clinica//ES",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        _fold_ics_line(f"X-WR-CALNAME:{_escape_ics_text(cal_name)}"),
        _fold_ics_line(f"X-WR-TIMEZONE:{settings.CLINIC_TIMEZONE}"),
    ]

    event_lines: list[str] = []
    for appointment in appointments:
        event_lines.extend(_build_vevent_lines(appointment, appointment.patient, doctor))

    lines = [*header_lines, *event_lines, "END:VCALENDAR"]
    return "\r\n".join(lines) + "\r\n"
