# Exportación centralizada de modelos para facilitar imports y detección en Alembic
from app.models.appointment import Appointment, AppointmentStatus
from app.models.clinical_document import ClinicalDocument
from app.models.clinical_record import ClinicalRecord
from app.models.google_token import GoogleCalendarToken
from app.models.instruction_template import InstructionTemplate
from app.models.odontogram import OdontogramTooth
from app.models.patient import Anamnesis, Patient
from app.models.user import User

__all__ = [
    "User",
    "Patient",
    "Anamnesis",
    "Appointment",
    "AppointmentStatus",
    "ClinicalRecord",
    "ClinicalDocument",
    "OdontogramTooth",
    "InstructionTemplate",
    "GoogleCalendarToken",
]
