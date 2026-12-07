import html
import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings
from app.models.appointment import Appointment
from app.models.patient import Patient
from app.models.user import User
from app.services.calendar_ics_service import generate_appointment_ics

logger = logging.getLogger(__name__)


def is_smtp_configured() -> bool:
    """Verifica si las credenciales SMTP están configuradas en el entorno."""
    return bool(settings.SMTP_USER and settings.SMTP_PASSWORD)


def send_appointment_reminder_email(
    appointment: Appointment,
    patient: Patient,
    doctor: User,
) -> bool:
    """Envía recordatorio de cita (texto, HTML y adjunto .ics) vía SMTP TLS."""
    if not is_smtp_configured():
        logger.info(
            "SMTP no configurado; se omite envío de correo para cita %s.",
            appointment.id,
        )
        return False

    if not patient.email or not patient.email.strip():
        logger.info(
            "Paciente %s no tiene correo registrado; se omite envío para cita %s.",
            patient.id,
            appointment.id,
        )
        return False

    recipient = patient.email.strip()
    clinic_name = doctor.clinic_name or "Consultorio Odontológico"
    doctor_label = f"Dr(a). {doctor.full_name}"
    date_str = appointment.start_time.strftime("%d/%m/%Y")
    time_str = appointment.start_time.strftime("%H:%M")

    plain_body = (
        f"Hola {patient.first_name},\n\n"
        f"Te recordamos tu próxima cita odontológica en {clinic_name}:\n"
        f"- Fecha: {date_str}\n"
        f"- Hora: {time_str}\n"
        f"- Motivo: {appointment.reason}\n"
        f"- Profesional: {doctor_label}\n\n"
        "Adjuntamos la invitación de calendario (.ics) para que puedas agregarla con un clic.\n"
        "Si necesitas reprogramar tu turno, por favor comunícate con nosotros con anticipación.\n\n"
        f"Atentamente,\n{clinic_name}"
    )

    safe_name = html.escape(patient.first_name)
    safe_clinic = html.escape(clinic_name)
    safe_doctor = html.escape(doctor_label)
    safe_reason = html.escape(appointment.reason)

    html_body = f"""
    <!DOCTYPE html>
    <html lang="es">
      <body style="margin:0;padding:24px;background-color:#f4f7f8;font-family:Arial,sans-serif;color:#0f172a;">
        <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <div style="background:#0f766e;padding:20px 24px;color:#ffffff;">
            <h1 style="margin:0;font-size:20px;">{safe_clinic}</h1>
            <p style="margin:4px 0 0;font-size:13px;opacity:0.9;">Recordatorio de cita odontológica</p>
          </div>
          <div style="padding:24px;">
            <p style="margin:0 0 14px;font-size:15px;">Hola <strong>{safe_name}</strong>,</p>
            <p style="margin:0 0 16px;font-size:14px;color:#475569;line-height:1.5;">
              Te recordamos los detalles de tu próxima cita programada:
            </p>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;margin-bottom:18px;">
              <p style="margin:0 0 6px;font-size:14px;"><strong>Fecha:</strong> {date_str}</p>
              <p style="margin:0 0 6px;font-size:14px;"><strong>Hora:</strong> {time_str}</p>
              <p style="margin:0 0 6px;font-size:14px;"><strong>Motivo:</strong> {safe_reason}</p>
              <p style="margin:0;font-size:14px;"><strong>Odontólogo:</strong> {safe_doctor}</p>
            </div>
            <p style="margin:0;font-size:13px;color:#64748b;line-height:1.5;">
              Adjuntamos el evento de calendario (.ics) para guardarlo fácilmente en tu agenda.
              Si necesitas reprogramar tu cita, contáctanos con anticipación.
            </p>
          </div>
          <div style="padding:12px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#94a3b8;text-align:right;">
            Enviado automáticamente por OdontoSync
          </div>
        </div>
      </body>
    </html>
    """

    msg = EmailMessage()
    msg["Subject"] = f"Recordatorio de cita odontológica - {date_str} {time_str}"
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_USER}>"
    msg["To"] = recipient
    reply_to_email = (
        doctor.clinic_email.strip()
        if doctor.clinic_email and doctor.clinic_email.strip()
        else (doctor.email.strip() if doctor.email and doctor.email.strip() else None)
    )
    if reply_to_email:
        msg["Reply-To"] = reply_to_email
    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    # Adjunta el evento iCalendar (.ics) para tarjetas interactivas en Gmail/Apple Mail/Outlook
    ics_bytes = generate_appointment_ics(appointment, patient, doctor).encode("utf-8")
    msg.add_attachment(
        ics_bytes,
        maintype="text",
        subtype="calendar",
        filename=f"cita_{appointment.id}.ics",
        params={"method": "PUBLISH", "charset": "utf-8"},
    )

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.error(
            "Error enviando correo de recordatorio para cita %s (%s): %s",
            appointment.id,
            recipient,
            exc,
        )
        return False
