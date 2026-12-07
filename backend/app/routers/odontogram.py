from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.database import get_db
from app.models.odontogram import OdontogramTooth
from app.models.patient import Patient
from app.models.user import User
from app.schemas.odontogram import (
    SURFACE_KEYS,
    VALID_ADULT_FDI_TEETH_SET,
    OdontogramBatchUpdate,
    OdontogramResponse,
    OdontogramSummary,
    OdontogramToothResponse,
    OdontogramToothUpdate,
)

router = APIRouter(
    prefix="/api/v1/patients",
    tags=["Odontogram"],
)


def _get_owned_patient_or_404(
    db: Session,
    patient_id: int,
    user_id: int,
) -> Patient:
    """Valida estrictamente que el paciente exista y pertenezca al odontólogo actual."""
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


def _validate_fdi_tooth_or_422(tooth_number: int) -> None:
    """Verifica que la pieza pertenezca a la dentición adulta FDI (32 piezas)."""
    if tooth_number not in VALID_ADULT_FDI_TEETH_SET:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Pieza dental FDI inválida. Usa numeración adulta válida (11-18, 21-28, 31-38, 41-48).",
        )


def _apply_tooth_upsert_or_delete(
    db: Session,
    user_id: int,
    patient_id: int,
    tooth_number: int,
    payload: OdontogramToothUpdate,
) -> None:
    """Aplica almacenamiento disperso: elimina la fila si queda sana o crea/actualiza si tiene hallazgos."""
    existing = (
        db.query(OdontogramTooth)
        .filter(
            OdontogramTooth.user_id == user_id,
            OdontogramTooth.patient_id == patient_id,
            OdontogramTooth.tooth_number == tooth_number,
        )
        .first()
    )

    if payload.is_completely_healthy():
        if existing is not None:
            db.delete(existing)
        return

    surfaces_dict = payload.surfaces.model_dump()
    if existing is None:
        new_tooth = OdontogramTooth(
            user_id=user_id,
            patient_id=patient_id,
            tooth_number=tooth_number,
            tooth_status=payload.tooth_status,
            has_crown=payload.has_crown,
            has_endodontics=payload.has_endodontics,
            surfaces=surfaces_dict,
            notes=payload.notes,
        )
        db.add(new_tooth)
    else:
        existing.tooth_status = payload.tooth_status
        existing.has_crown = payload.has_crown
        existing.has_endodontics = payload.has_endodontics
        existing.surfaces = surfaces_dict
        existing.notes = payload.notes


def _build_odontogram_response(
    db: Session,
    user_id: int,
    patient_id: int,
) -> OdontogramResponse:
    """Consulta las piezas con hallazgos del paciente y calcula los totales agregados."""
    rows = (
        db.query(OdontogramTooth)
        .filter(
            OdontogramTooth.user_id == user_id,
            OdontogramTooth.patient_id == patient_id,
        )
        .order_by(OdontogramTooth.tooth_number.asc())
        .all()
    )

    caries_teeth = 0
    restoration_teeth = 0
    missing_teeth = 0
    extraction_teeth = 0
    crown_teeth = 0
    endodontics_teeth = 0

    for row in rows:
        if row.tooth_status == "missing":
            missing_teeth += 1
            continue
        if row.tooth_status == "extraction":
            extraction_teeth += 1
        if row.has_crown:
            crown_teeth += 1
        if row.has_endodontics:
            endodontics_teeth += 1

        surfaces = row.surfaces if isinstance(row.surfaces, dict) else {}
        values = [surfaces.get(key, "healthy") for key in SURFACE_KEYS]
        if any(val == "caries" for val in values):
            caries_teeth += 1
        if any(val == "restoration" for val in values):
            restoration_teeth += 1

    latest_updated_at = max((row.updated_at for row in rows), default=None)

    summary = OdontogramSummary(
        total_findings=len(rows),
        caries_teeth=caries_teeth,
        restoration_teeth=restoration_teeth,
        missing_teeth=missing_teeth,
        extraction_teeth=extraction_teeth,
        crown_teeth=crown_teeth,
        endodontics_teeth=endodontics_teeth,
    )

    return OdontogramResponse(
        patient_id=patient_id,
        updated_at=latest_updated_at,
        summary=summary,
        teeth=[OdontogramToothResponse.model_validate(row) for row in rows],
    )


@router.get("/{patient_id}/odontogram", response_model=OdontogramResponse)
def get_patient_odontogram(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retorna el odontograma adulto FDI del paciente junto con su resumen clínico."""
    _get_owned_patient_or_404(db, patient_id, current_user.id)
    return _build_odontogram_response(db, current_user.id, patient_id)


@router.put(
    "/{patient_id}/odontogram/teeth/{tooth_number}",
    response_model=OdontogramResponse,
)
def upsert_odontogram_tooth(
    patient_id: int,
    tooth_number: int,
    payload: OdontogramToothUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Crea, actualiza o limpia (si queda sana) una pieza dental FDI del paciente."""
    _get_owned_patient_or_404(db, patient_id, current_user.id)
    _validate_fdi_tooth_or_422(tooth_number)

    _apply_tooth_upsert_or_delete(
        db=db,
        user_id=current_user.id,
        patient_id=patient_id,
        tooth_number=tooth_number,
        payload=payload,
    )
    db.commit()
    return _build_odontogram_response(db, current_user.id, patient_id)


@router.put("/{patient_id}/odontogram", response_model=OdontogramResponse)
def batch_update_odontogram(
    patient_id: int,
    payload: OdontogramBatchUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Actualiza múltiples piezas del odontograma en una única transacción."""
    _get_owned_patient_or_404(db, patient_id, current_user.id)

    for item in payload.teeth:
        _apply_tooth_upsert_or_delete(
            db=db,
            user_id=current_user.id,
            patient_id=patient_id,
            tooth_number=item.tooth_number,
            payload=item,
        )

    db.commit()
    return _build_odontogram_response(db, current_user.id, patient_id)


@router.delete(
    "/{patient_id}/odontogram/teeth/{tooth_number}",
    response_model=OdontogramResponse,
)
def delete_odontogram_tooth(
    patient_id: int,
    tooth_number: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Restablece una pieza dental FDI a estado sano eliminando su registro si existe."""
    _get_owned_patient_or_404(db, patient_id, current_user.id)
    _validate_fdi_tooth_or_422(tooth_number)

    existing = (
        db.query(OdontogramTooth)
        .filter(
            OdontogramTooth.user_id == current_user.id,
            OdontogramTooth.patient_id == patient_id,
            OdontogramTooth.tooth_number == tooth_number,
        )
        .first()
    )
    if existing is not None:
        db.delete(existing)
        db.commit()

    return _build_odontogram_response(db, current_user.id, patient_id)
