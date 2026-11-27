from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.database import get_db
from app.models.instruction_template import InstructionTemplate
from app.models.user import User
from app.schemas.template import TemplateCreate, TemplateResponse, TemplateUpdate

router = APIRouter(
    prefix="/api/v1/templates",
    tags=["Instruction Templates"],
)

# Plantillas odontológicas iniciales útiles para agilizar la hoja de indicaciones
DEFAULT_TEMPLATES = [
    {
        "title": "Cuidados Post-Extracción",
        "category": "Cirugía",
        "content": (
            "• Mantener mordida la gasa estéril durante 30 a 45 minutos.\n"
            "• No enjuagarse, escupir con fuerza ni usar pitillo durante las primeras 24 horas.\n"
            "• Aplicar compresa fría externa en intervalos de 15 minutos durante las primeras 6 horas.\n"
            "• Consumir alimentos blandos y fríos o tibios; evitar comidas calientes, picantes o con semillas.\n"
            "• No fumar ni consumir bebidas alcohólicas por al menos 72 horas.\n"
            "• Tomar la medicación analgésica/antibiótica exactamente según lo recetado."
        ),
    },
    {
        "title": "Posterior a Limpieza / Profilaxis",
        "category": "Prevención",
        "content": (
            "• Evitar alimentos o bebidas con colorantes intensos (café, té, vino tinto) durante las próximas 4 horas.\n"
            "• Es normal notar leve sensibilidad al frío o ligero sangrado en encías durante las primeras 24-48 horas.\n"
            "• Cepillar suavemente con pasta dental para sensibilidad e hilo dental diario.\n"
            "• Programar control preventivo cada 6 meses."
        ),
    },
    {
        "title": "Cuidados Post-Blanqueamiento",
        "category": "Estética",
        "content": (
            "• Seguir dieta blanca durante 48 a 72 horas (evitar café, té, vino tinto, salsa de soya, remolacha y cigarrillo).\n"
            "• Evitar bebidas muy frías o muy calientes si presenta sensibilidad dental temporal.\n"
            "• Usar pasta desensibilizante según indicación profesional.\n"
            "• Mantener higiene bucal rigurosa después de cada comida."
        ),
    },
    {
        "title": "Posterior a Endodoncia",
        "category": "Endodoncia",
        "content": (
            "• Evitar masticar alimentos duros del lado tratado hasta colocar la restauración definitiva.\n"
            "• Es normal sentir molestia leve al morder durante 2 a 4 días mientras desinflama el tejido.\n"
            "• Tomar los analgésicos indicados en caso de dolor.\n"
            "• Acudir puntualmente a su cita de rehabilitación definitiva para evitar fracturas o filtraciones."
        ),
    },
    {
        "title": "Cuidados con Ortodoncia / Brackets",
        "category": "Ortodoncia",
        "content": (
            "• Evitar alimentos duros, pegajosos o crujientes (chicles, turrones, hielo, frutos secos duros).\n"
            "• Cortar frutas y carnes en trozos pequeños antes de masticar.\n"
            "• Cepillar después de cada comida usando cepillo de ortodoncia e interdental.\n"
            "• Si algún bracket o alambre roza la mejilla, colocar cera de ortodoncia y avisar a la consulta."
        ),
    },
]


def _get_owned_template_or_404(
    db: Session,
    template_id: int,
    user_id: int,
) -> InstructionTemplate:
    """Obtiene una plantilla verificando existencia y propiedad del doctor actual."""
    template = (
        db.query(InstructionTemplate)
        .filter(
            InstructionTemplate.id == template_id,
            InstructionTemplate.user_id == user_id,
        )
        .first()
    )
    if template is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Plantilla de indicaciones no encontrada",
        )
    return template


@router.get("/", response_model=list[TemplateResponse])
def list_templates(
    search: str | None = None,
    category: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista las plantillas del odontólogo autenticado ordenadas por título."""
    query = db.query(InstructionTemplate).filter(
        InstructionTemplate.user_id == current_user.id
    )

    if category and category.strip():
        query = query.filter(
            InstructionTemplate.category.ilike(category.strip())
        )

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                InstructionTemplate.title.ilike(pattern),
                InstructionTemplate.content.ilike(pattern),
                InstructionTemplate.category.ilike(pattern),
            )
        )

    return query.order_by(InstructionTemplate.title.asc()).all()


@router.post(
    "/",
    response_model=TemplateResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_template(
    payload: TemplateCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Crea una nueva plantilla rápida asociada al odontólogo actual."""
    template = InstructionTemplate(
        user_id=current_user.id,
        title=payload.title.strip(),
        category=payload.category.strip() if payload.category else None,
        content=payload.content.strip(),
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    return template


@router.post(
    "/seed-defaults",
    response_model=list[TemplateResponse],
    status_code=status.HTTP_201_CREATED,
)
def seed_default_templates(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Inserta las 5 plantillas odontológicas base si aún no existen para el doctor."""
    existing_titles = {
        row[0].strip().lower()
        for row in db.query(InstructionTemplate.title)
        .filter(InstructionTemplate.user_id == current_user.id)
        .all()
    }

    inserted = False
    for item in DEFAULT_TEMPLATES:
        if item["title"].strip().lower() not in existing_titles:
            db.add(
                InstructionTemplate(
                    user_id=current_user.id,
                    title=item["title"],
                    category=item["category"],
                    content=item["content"],
                )
            )
            inserted = True

    if inserted:
        db.commit()

    return (
        db.query(InstructionTemplate)
        .filter(InstructionTemplate.user_id == current_user.id)
        .order_by(InstructionTemplate.title.asc())
        .all()
    )


@router.patch("/{template_id}", response_model=TemplateResponse)
def update_template(
    template_id: int,
    payload: TemplateUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Actualiza parcialmente una plantilla propiedad del odontólogo autenticado."""
    template = _get_owned_template_or_404(db, template_id, current_user.id)
    update_data = payload.model_dump(exclude_unset=True)

    for field in ("title", "category", "content"):
        if field in update_data and isinstance(update_data[field], str):
            cleaned = update_data[field].strip()
            update_data[field] = cleaned if cleaned or field != "category" else None

    for field, value in update_data.items():
        setattr(template, field, value)

    db.commit()
    db.refresh(template)
    return template


@router.delete("/{template_id}")
def delete_template(
    template_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Elimina una plantilla verificando que pertenezca al odontólogo autenticado."""
    template = _get_owned_template_or_404(db, template_id, current_user.id)
    db.delete(template)
    db.commit()
    return {
        "detail": "Plantilla eliminada correctamente",
        "template_id": template_id,
    }
