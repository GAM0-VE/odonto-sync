import logging
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy.orm import joinedload

from app.core.config import settings
from app.db.database import SessionLocal
from app.models.appointment import Appointment, AppointmentStatus
from app.services.email_service import is_smtp_configured, send_appointment_reminder_email

logger = logging.getLogger(__name__)

# Instancia global del scheduler en segundo plano
scheduler = BackgroundScheduler(timezone=ZoneInfo(settings.CLINIC_TIMEZONE))


def process_pending_reminders() -> dict[str, int]:
    """Busca citas próximas sin recordatorio y envía correos automáticos vía SMTP."""
    db = SessionLocal()
    checked = 0
    sent = 0
    skipped_no_email = 0
    errors = 0

    try:
        tz = ZoneInfo(settings.CLINIC_TIMEZONE)
        now_local = datetime.now(tz).replace(tzinfo=None)
        window_end = now_local + timedelta(hours=settings.REMINDER_HOURS_BEFORE)

        pending_appointments = (
            db.query(Appointment)
            .options(
                joinedload(Appointment.patient),
                joinedload(Appointment.user),
            )
            .filter(
                Appointment.status.in_(
                    [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED]
                ),
                Appointment.reminder_sent.is_(False),
                Appointment.start_time > now_local,
                Appointment.start_time <= window_end,
            )
            .order_by(Appointment.start_time.asc())
            .all()
        )

        smtp_ready = is_smtp_configured()

        for appointment in pending_appointments:
            checked += 1
            patient = appointment.patient
            doctor = appointment.user

            if patient is None or not patient.email or not patient.email.strip():
                skipped_no_email += 1
                continue

            if not smtp_ready:
                errors += 1
                continue

            success = send_appointment_reminder_email(appointment, patient, doctor)
            if success:
                appointment.reminder_sent = True
                appointment.reminder_sent_at = now_local
                db.commit()
                sent += 1
            else:
                errors += 1

        return {
            "checked": checked,
            "sent": sent,
            "skipped_no_email": skipped_no_email,
            "errors": errors,
        }
    except Exception as exc:
        logger.error("Error procesando recordatorios pendientes: %s", exc)
        return {
            "checked": checked,
            "sent": sent,
            "skipped_no_email": skipped_no_email,
            "errors": errors + 1,
        }
    finally:
        db.close()


def start_scheduler() -> None:
    """Inicia APScheduler con el job periódico de recordatorios si aún no está activo."""
    if scheduler.running:
        return

    scheduler.add_job(
        process_pending_reminders,
        trigger="interval",
        minutes=settings.REMINDER_CHECK_INTERVAL_MINUTES,
        id="appointment_reminders",
        replace_existing=True,
        max_instances=1,
    )
    scheduler.start()
    logger.info(
        "APScheduler iniciado (zona=%s, intervalo=%s min).",
        settings.CLINIC_TIMEZONE,
        settings.REMINDER_CHECK_INTERVAL_MINUTES,
    )


def stop_scheduler() -> None:
    """Detiene el scheduler de forma segura al apagar la aplicación."""
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("APScheduler detenido correctamente.")


def is_scheduler_running() -> bool:
    """Indica si el motor de recordatorios en segundo plano está activo."""
    return bool(scheduler.running)
