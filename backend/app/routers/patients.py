from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.db.database import get_db
from app.models.patient import Anamnesis, Patient
from app.models.user import User
from app.schemas.patient import (
    AnamnesisResponse,
    AnamnesisUpsert,
    PatientCreate,
    PatientListResponse,
    PatientResponse,
    PatientUpdate,
)

# Todas las rutas del módulo de pacientes requieren sesión JWT válida y aíslan por odontólogo
router = APIRouter(
    prefix="/api/v1/patients",
    tags=["Patients"],
)


def _get_patient_or_404(
    db: Session,
    patient_id: int,
    user_id: int,
) -> Patient:
    """Obtiene un paciente del odontólogo actual con su anamnesis o lanza 404."""
    patient = (
        db.query(Patient)
        .options(joinedload(Patient.anamnesis))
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


@router.post(
    "/",
    response_model=PatientResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_patient(
    payload: PatientCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Crea un paciente perteneciente al odontólogo actual junto con su anamnesis inicial."""
    existing = (
        db.query(Patient)
        .filter(
            Patient.user_id == current_user.id,
            Patient.document_id == payload.document_id,
        )
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe un paciente registrado con ese documento de identidad",
        )

    patient = Patient(
        user_id=current_user.id,
        document_id=payload.document_id,
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        birth_date=payload.birth_date,
        phone=payload.phone,
        email=payload.email.strip().lower() if payload.email else None,
        address=payload.address.strip() if payload.address else None,
        consultation_reason=payload.consultation_reason,
    )

    anamnesis_data = payload.anamnesis.model_dump() if payload.anamnesis else {}
    patient.anamnesis = Anamnesis(**anamnesis_data)

    try:
        db.add(patient)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe un paciente registrado con ese documento de identidad",
        ) from exc

    return _get_patient_or_404(db, patient.id, current_user.id)


@router.get("/", response_model=PatientListResponse)
def list_patients(
    search: str | None = None,
    include_inactive: bool = False,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista únicamente los pacientes del odontólogo actual con búsqueda y paginación."""
    query = db.query(Patient).filter(Patient.user_id == current_user.id)

    if not include_inactive:
        query = query.filter(Patient.is_active.is_(True))

    if search and search.strip():
        search_pattern = f"%{search.strip()}%"
        full_name_expr = func.concat(Patient.first_name, " ", Patient.last_name)
        query = query.filter(
            or_(
                Patient.first_name.ilike(search_pattern),
                Patient.last_name.ilike(search_pattern),
                Patient.document_id.ilike(search_pattern),
                Patient.phone.ilike(search_pattern),
                full_name_expr.ilike(search_pattern),
            )
        )

    total = query.count()
    items = (
        query.options(joinedload(Patient.anamnesis))
        .order_by(Patient.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    return PatientListResponse(total=total, items=items)


@router.get("/{patient_id}", response_model=PatientResponse)
def get_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Obtiene el detalle de un paciente verificando que pertenezca al odontólogo."""
    return _get_patient_or_404(db, patient_id, current_user.id)


@router.patch("/{patient_id}", response_model=PatientResponse)
def update_patient(
    patient_id: int,
    payload: PatientUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Actualiza parcialmente los datos demográficos de un paciente del odontólogo."""
    patient = _get_patient_or_404(db, patient_id, current_user.id)
    update_data = payload.model_dump(exclude_unset=True)

    if (
        "document_id" in update_data
        and update_data["document_id"] is not None
        and update_data["document_id"] != patient.document_id
    ):
        duplicate = (
            db.query(Patient)
            .filter(
                Patient.user_id == current_user.id,
                Patient.document_id == update_data["document_id"],
                Patient.id != patient_id,
            )
            .first()
        )
        if duplicate is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ya existe otro paciente registrado con ese documento de identidad",
            )

    # Normaliza campos de texto opcionales si fueron incluidos en el PATCH
    for field in ("first_name", "last_name", "address"):
        if field in update_data and isinstance(update_data[field], str):
            update_data[field] = update_data[field].strip()

    if "email" in update_data and isinstance(update_data["email"], str):
        update_data["email"] = update_data["email"].strip().lower()

    for field, value in update_data.items():
        setattr(patient, field, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe otro paciente registrado con ese documento de identidad",
        ) from exc

    return _get_patient_or_404(db, patient.id, current_user.id)


@router.delete("/{patient_id}")
def deactivate_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Desactiva lógicamente a un paciente propio preservando su historial."""
    patient = _get_patient_or_404(db, patient_id, current_user.id)
    patient.is_active = False
    db.commit()
    return {
        "detail": "Paciente desactivado correctamente",
        "patient_id": patient_id,
    }


@router.put("/{patient_id}/anamnesis", response_model=AnamnesisResponse)
def upsert_patient_anamnesis(
    patient_id: int,
    payload: AnamnesisUpsert,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Crea o actualiza la anamnesis médica 1 a 1 de un paciente del odontólogo."""
    patient = _get_patient_or_404(db, patient_id, current_user.id)
    anamnesis_data = payload.model_dump()

    if patient.anamnesis is not None:
        for field, value in anamnesis_data.items():
            setattr(patient.anamnesis, field, value)
    else:
        patient.anamnesis = Anamnesis(patient_id=patient.id, **anamnesis_data)

    db.commit()
    db.refresh(patient.anamnesis)
    return patient.anamnesis
