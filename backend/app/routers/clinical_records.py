from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.db.database import get_db
from app.models.appointment import Appointment
from app.models.clinical_record import ClinicalRecord
from app.models.patient import Patient
from app.models.user import User
from app.schemas.clinical_record import (
    ClinicalRecordCreate,
    ClinicalRecordResponse,
    ClinicalRecordUpdate,
    WhatsAppLinkResponse,
)
from app.services.clinical_document_service import (
    build_whatsapp_indications_link,
    generate_indications_pdf,
)

router = APIRouter(
    prefix="/api/v1/clinical-records",
    tags=["Clinical Records"],
)


def _normalize_visit_date(visit_date: datetime | None) -> datetime:
    """Normaliza la fecha a UTC naive para almacenamiento consistente en MySQL DATETIME."""
    if visit_date is None:
        return datetime.now(timezone.utc).replace(tzinfo=None)
    if visit_date.tzinfo is not None:
        return visit_date.astimezone(timezone.utc).replace(tzinfo=None)
    return visit_date


def _to_record_response(record: ClinicalRecord) -> ClinicalRecordResponse:
    """Serializa una evolución clínica incluyendo el nombre del odontólogo."""
    response = ClinicalRecordResponse.model_validate(record)
    response.doctor_name = record.user.full_name if record.user else None
    return response


def _get_owned_patient_or_404(
    db: Session,
    patient_id: int,
    user_id: int,
) -> Patient:
    """Valida que el paciente exista y pertenezca al odontólogo autenticado."""
    patient = (
        db.query(Patient)
        .filter(
            Patient.id == patient_id,
            Patient.user_id == user_id,
        )
        .first()
    )
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Paciente no encontrado",
        )
    return patient


def _get_record_or_404(
    db: Session,
    record_id: int,
    user_id: int,
    *,
    with_patient: bool = False,
) -> ClinicalRecord:
    """Busca una evolución clínica validando pertenencia estricta al odontólogo actual."""
    query = db.query(ClinicalRecord).options(joinedload(ClinicalRecord.user))
    if with_patient:
        query = query.options(joinedload(ClinicalRecord.patient))

    record = (
        query.join(Patient, ClinicalRecord.patient_id == Patient.id)
        .filter(
            ClinicalRecord.id == record_id,
            ClinicalRecord.user_id == user_id,
            Patient.user_id == user_id,
        )
        .first()
    )
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Evolución clínica no encontrada",
        )
    return record


@router.post(
    "/",
    response_model=ClinicalRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_clinical_record(
    payload: ClinicalRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Registra una nueva evolución clínica validando pertenencia del paciente y cita."""
    _get_owned_patient_or_404(db, payload.patient_id, current_user.id)

    if payload.appointment_id is not None:
        appointment = (
            db.query(Appointment)
            .filter(
                Appointment.id == payload.appointment_id,
                Appointment.user_id == current_user.id,
            )
            .first()
        )
        if appointment is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Cita asociada no encontrada",
            )
        if appointment.patient_id != payload.patient_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La cita indicada no pertenece al paciente seleccionado",
            )

    record = ClinicalRecord(
        patient_id=payload.patient_id,
        user_id=current_user.id,
        appointment_id=payload.appointment_id,
        visit_date=_normalize_visit_date(payload.visit_date),
        tooth_number=payload.tooth_number.strip() if payload.tooth_number else None,
        procedure_performed=payload.procedure_performed.strip(),
        technical_notes=payload.technical_notes.strip() if payload.technical_notes else None,
        patient_diagnosis=(
            payload.patient_diagnosis.strip() if payload.patient_diagnosis else None
        ),
        care_instructions=(
            payload.care_instructions.strip() if payload.care_instructions else None
        ),
    )

    db.add(record)
    db.commit()
    created_record = _get_record_or_404(db, record.id, current_user.id)
    return _to_record_response(created_record)


@router.get("/patient/{patient_id}", response_model=list[ClinicalRecordResponse])
def list_patient_clinical_records(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista las evoluciones de un paciente propio ordenadas de más reciente a más antigua."""
    _get_owned_patient_or_404(db, patient_id, current_user.id)

    records = (
        db.query(ClinicalRecord)
        .options(joinedload(ClinicalRecord.user))
        .filter(
            ClinicalRecord.patient_id == patient_id,
            ClinicalRecord.user_id == current_user.id,
        )
        .order_by(ClinicalRecord.created_at.desc(), ClinicalRecord.id.desc())
        .all()
    )
    return [_to_record_response(record) for record in records]


@router.get("/{record_id}", response_model=ClinicalRecordResponse)
def get_clinical_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Obtiene el detalle de una evolución clínica del odontólogo actual."""
    record = _get_record_or_404(db, record_id, current_user.id)
    return _to_record_response(record)


@router.patch("/{record_id}", response_model=ClinicalRecordResponse)
def update_clinical_record(
    record_id: int,
    payload: ClinicalRecordUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Actualiza parcialmente una evolución clínica del odontólogo actual."""
    record = _get_record_or_404(db, record_id, current_user.id)
    update_data = payload.model_dump(exclude_unset=True)

    if "visit_date" in update_data and update_data["visit_date"] is not None:
        update_data["visit_date"] = _normalize_visit_date(update_data["visit_date"])

    for field in (
        "tooth_number",
        "procedure_performed",
        "technical_notes",
        "patient_diagnosis",
        "care_instructions",
    ):
        if field in update_data and isinstance(update_data[field], str):
            cleaned = update_data[field].strip()
            if field == "procedure_performed":
                update_data[field] = cleaned
            else:
                update_data[field] = cleaned or None

    for field, value in update_data.items():
        setattr(record, field, value)

    db.commit()
    updated_record = _get_record_or_404(db, record.id, current_user.id)
    return _to_record_response(updated_record)


@router.delete("/{record_id}")
def delete_clinical_record(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Elimina una evolución clínica verificando pertenencia al odontólogo actual."""
    record = _get_record_or_404(db, record_id, current_user.id)

    db.delete(record)
    db.commit()
    return {
        "detail": "Evolución clínica eliminada correctamente",
        "record_id": record_id,
    }


@router.get(
    "/{record_id}/pdf",
    response_class=Response,
    responses={
        200: {
            "content": {
                "application/pdf": {
                    "schema": {"type": "string", "format": "binary"}
                }
            }
        }
    },
)
def get_clinical_record_pdf(
    record_id: int,
    download: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Genera y devuelve el PDF de diagnóstico e indicaciones de un registro propio."""
    record = _get_record_or_404(db, record_id, current_user.id, with_patient=True)
    pdf_bytes = generate_indications_pdf(record, record.patient, record.user)
    filename = f"indicaciones_{record.patient.document_id}_{record.id}.pdf"
    disposition = "attachment" if download else "inline"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'{disposition}; filename="{filename}"',
        },
    )


@router.get("/{record_id}/whatsapp-link", response_model=WhatsAppLinkResponse)
def get_clinical_record_whatsapp_link(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Genera el mensaje de indicaciones y el enlace wa.me de un registro propio."""
    record = _get_record_or_404(db, record_id, current_user.id, with_patient=True)
    return build_whatsapp_indications_link(record, record.patient, record.user)
