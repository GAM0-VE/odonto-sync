import re

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.db.database import get_db
from app.models.clinical_document import ClinicalDocument
from app.models.clinical_record import ClinicalRecord
from app.models.odontogram import OdontogramTooth
from app.models.patient import Patient
from app.models.user import User
from app.schemas.clinical_document import (
    ClinicalDocumentCreate,
    ClinicalDocumentResponse,
)
from app.services.clinical_document_service import (
    generate_consent_pdf,
    generate_patient_history_pdf,
    generate_prescription_pdf,
)

router = APIRouter(
    prefix="/api/v1/patients",
    tags=["Clinical Documents"],
)

PDF_OPENAPI_RESPONSE = {
    200: {
        "content": {
            "application/pdf": {
                "schema": {"type": "string", "format": "binary"}
            }
        }
    }
}


def _sanitize_pdf_filename(raw_name: str) -> str:
    """Limpia un nombre de archivo PDF para la cabecera Content-Disposition."""
    cleaned = re.sub(r"[^a-zA-Z0-9_.-]+", "_", raw_name).strip("._")
    return cleaned or "documento.pdf"


def _get_owned_patient_or_404(
    db: Session,
    patient_id: int,
    user_id: int,
    *,
    with_anamnesis: bool = False,
) -> Patient:
    """Valida que el paciente exista y pertenezca al odontólogo autenticado."""
    query = db.query(Patient)
    if with_anamnesis:
        query = query.options(joinedload(Patient.anamnesis))

    patient = (
        query.filter(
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


def _get_owned_document_or_404(
    db: Session,
    patient_id: int,
    doc_id: int,
    user_id: int,
) -> ClinicalDocument:
    """Busca un documento clínico verificando pertenencia estricta de usuario y paciente."""
    doc = (
        db.query(ClinicalDocument)
        .options(joinedload(ClinicalDocument.patient))
        .join(Patient, ClinicalDocument.patient_id == Patient.id)
        .filter(
            ClinicalDocument.id == doc_id,
            ClinicalDocument.patient_id == patient_id,
            ClinicalDocument.user_id == user_id,
            Patient.user_id == user_id,
        )
        .first()
    )
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Documento clínico no encontrado",
        )
    return doc


@router.get(
    "/{patient_id}/history-pdf",
    response_class=Response,
    responses=PDF_OPENAPI_RESPONSE,
)
def get_patient_history_pdf(
    patient_id: int,
    include_technical_notes: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Genera el PDF completo de historia clínica del paciente del odontólogo."""
    patient = _get_owned_patient_or_404(
        db,
        patient_id,
        current_user.id,
        with_anamnesis=True,
    )
    records = (
        db.query(ClinicalRecord)
        .filter(
            ClinicalRecord.patient_id == patient_id,
            ClinicalRecord.user_id == current_user.id,
        )
        .order_by(ClinicalRecord.created_at.desc(), ClinicalRecord.id.desc())
        .all()
    )
    odontogram_teeth = (
        db.query(OdontogramTooth)
        .filter(
            OdontogramTooth.patient_id == patient_id,
            OdontogramTooth.user_id == current_user.id,
        )
        .order_by(OdontogramTooth.tooth_number.asc())
        .all()
    )

    pdf_bytes = generate_patient_history_pdf(
        patient=patient,
        anamnesis=patient.anamnesis,
        records=records,
        doctor=current_user,
        include_technical_notes=include_technical_notes,
        odontogram_teeth=odontogram_teeth,
    )
    filename = _sanitize_pdf_filename(f"historia_clinica_{patient.document_id}.pdf")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{patient_id}/documents", response_model=list[ClinicalDocumentResponse])
def list_patient_documents(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista las recetas y consentimientos del paciente ordenados del más reciente al más antiguo."""
    _get_owned_patient_or_404(db, patient_id, current_user.id)

    return (
        db.query(ClinicalDocument)
        .filter(
            ClinicalDocument.patient_id == patient_id,
            ClinicalDocument.user_id == current_user.id,
        )
        .order_by(ClinicalDocument.created_at.desc(), ClinicalDocument.id.desc())
        .all()
    )


@router.post(
    "/{patient_id}/documents",
    response_model=ClinicalDocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_patient_document(
    patient_id: int,
    payload: ClinicalDocumentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Crea y persiste una receta médica o consentimiento informado para el paciente."""
    _get_owned_patient_or_404(db, patient_id, current_user.id)

    document = ClinicalDocument(
        user_id=current_user.id,
        patient_id=patient_id,
        doc_type=payload.doc_type,
        title=payload.title,
        content=payload.content,
    )
    db.add(document)
    db.commit()
    db.refresh(document)
    return document


@router.delete("/{patient_id}/documents/{doc_id}")
def delete_patient_document(
    patient_id: int,
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Elimina un documento clínico verificando pertenencia al odontólogo actual."""
    document = _get_owned_document_or_404(db, patient_id, doc_id, current_user.id)
    db.delete(document)
    db.commit()
    return {
        "detail": "Documento clínico eliminado correctamente",
        "document_id": doc_id,
    }


@router.get(
    "/{patient_id}/documents/{doc_id}/pdf",
    response_class=Response,
    responses=PDF_OPENAPI_RESPONSE,
)
def get_patient_document_pdf(
    patient_id: int,
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Genera y descarga el PDF binario de una receta o consentimiento informado."""
    document = _get_owned_document_or_404(db, patient_id, doc_id, current_user.id)
    patient = document.patient

    if document.doc_type == "prescription":
        pdf_bytes = generate_prescription_pdf(document, patient, current_user)
        prefix = "receta"
    elif document.doc_type == "consent":
        pdf_bytes = generate_consent_pdf(document, patient, current_user)
        prefix = "consentimiento"
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tipo de documento no soportado para PDF",
        )

    filename = _sanitize_pdf_filename(f"{prefix}_{patient.document_id}_{document.id}.pdf")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
