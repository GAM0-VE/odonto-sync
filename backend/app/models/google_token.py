from datetime import datetime
from typing import Optional

from sqlalchemy import TIMESTAMP, DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class GoogleCalendarToken(Base):
    """Almacena credenciales OAuth 2.0 de Google Calendar asociadas a cada odontólogo."""

    __tablename__ = "google_calendar_tokens"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    access_token: Mapped[str] = mapped_column(Text, nullable=False)
    refresh_token: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    token_uri: Mapped[str] = mapped_column(
        String(255),
        default="https://oauth2.googleapis.com/token",
        nullable=False,
    )
    scopes: Mapped[str] = mapped_column(Text, nullable=False)
    expiry: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    calendar_id: Mapped[str] = mapped_column(
        String(255),
        default="primary",
        server_default="primary",
        nullable=False,
    )
    google_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP,
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relación 1 a 1 con el usuario odontólogo
    user: Mapped["User"] = relationship(back_populates="google_token")
