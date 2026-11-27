from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.config import settings
from app.db.database import get_db
from app.models.appointment import Appointment, AppointmentStatus
from app.models.user import User
from app.services.calendar_ics_service import (
    generate_calendar_feed_token,
    generate_doctor_feed_ics,
    verify_calendar_feed_token,
)
from app.services.email_service import is_smtp_configured
from app.services.reminder_scheduler import (
    is_scheduler_running,
    process_pending_reminders,
)

router = APIRouter(
    prefix="/api/v1/integrations",
    tags=["Integrations"],
)


@router.get("/status")
def get_integrations_status(current_user: User = Depends(get_current_user)):
    """Devuelve la URL de suscripción .ics del doctor y el estado del motor SMTP/APScheduler."""
    feed_token = generate_calendar_feed_token(current_user.id)
    feed_url = (
        f"{settings.BACKEND_PUBLIC_URL.rstrip('/')}"
        f"/api/v1/integrations/calendar/{feed_token}.ics"
    )

    return {
        "calendar_feed_url": feed_url,
        "smtp_configured": is_smtp_configured(),
        "smtp_user": settings.SMTP_USER,
        "scheduler_running": is_scheduler_running(),
        "reminder_hours_before": settings.REMINDER_HOURS_BEFORE,
        "reminder_interval_minutes": settings.REMINDER_CHECK_INTERVAL_MINUTES,
        "timezone": settings.CLINIC_TIMEZONE,
    }


@router.get(
    "/calendar/{feed_token}.ics",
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
def get_doctor_calendar_feed(
    feed_token: str,
    db: Session = Depends(get_db),
):
    """Feed público iCalendar (.ics) validado por token HMAC para suscripción en calendarios."""
    user_id = verify_calendar_feed_token(feed_token)
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feed de calendario no válido.",
        )

    doctor = db.get(User, user_id)
    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feed de calendario no encontrado.",
        )

    now_local = datetime.now(ZoneInfo(settings.CLINIC_TIMEZONE)).replace(tzinfo=None)
    since_date = now_local - timedelta(days=30)

    appointments = (
        db.query(Appointment)
        .options(joinedload(Appointment.patient))
        .filter(
            Appointment.user_id == user_id,
            Appointment.status.in_(
                [
                    AppointmentStatus.SCHEDULED,
                    AppointmentStatus.CONFIRMED,
                    AppointmentStatus.COMPLETED,
                ]
            ),
            Appointment.start_time >= since_date,
        )
        .order_by(Appointment.start_time.asc())
        .all()
    )

    ics_feed = generate_doctor_feed_ics(appointments, doctor)
    return Response(
        content=ics_feed.encode("utf-8"),
        media_type="text/calendar; charset=utf-8",
        headers={
            "Cache-Control": "no-cache, must-revalidate",
        },
    )


@router.post("/reminders/run-now")
def run_reminders_now(current_user: User = Depends(get_current_user)):
    """Ejecuta manualmente el motor de recordatorios de citas y devuelve un resumen."""
    return process_pending_reminders()
