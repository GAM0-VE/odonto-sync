import io
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.storage import LOGOS_DIR, build_logo_url, resolve_safe_logo_path
from app.db.database import get_db
from app.models.user import User
from app.schemas.profile import ProfileResponse, ProfileUpdate

router = APIRouter(
    prefix="/api/v1/profile",
    tags=["Profile"],
)

ALLOWED_LOGO_MIME_TYPES = {"image/png", "image/jpeg", "image/webp"}
MAX_LOGO_BYTES = 2 * 1024 * 1024
MAX_LOGO_WIDTH_PX = 600


def _to_profile_response(user: User) -> ProfileResponse:
    """Construye la respuesta de perfil incluyendo la URL segura del logo si existe."""
    response = ProfileResponse.model_validate(user)
    response.logo_url = build_logo_url(user.clinic_logo_path)
    return response


def _remove_logo_file(filename: str | None) -> None:
    """Elimina del disco el logo anterior sin fallar si ya no existe."""
    existing_path = resolve_safe_logo_path(filename)
    if existing_path is not None:
        existing_path.unlink(missing_ok=True)


@router.get("/", response_model=ProfileResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    """Retorna los datos de perfil e identidad clínica del odontólogo autenticado."""
    return _to_profile_response(current_user)


@router.patch("/", response_model=ProfileResponse)
def update_profile(
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Actualiza parcialmente los datos de identidad del consultorio."""
    update_data = payload.model_dump(exclude_unset=True)

    # Evita dejar full_name o currency_symbol en None si no se enviaron con valor válido
    for required_field in ("full_name", "currency_symbol"):
        if required_field in update_data and update_data[required_field] is None:
            update_data.pop(required_field)

    if "clinic_email" in update_data and update_data["clinic_email"]:
        update_data["clinic_email"] = update_data["clinic_email"].strip().lower()

    for field, value in update_data.items():
        setattr(current_user, field, value)

    db.commit()
    db.refresh(current_user)
    return _to_profile_response(current_user)


@router.post("/logo", response_model=ProfileResponse)
async def upload_clinic_logo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Valida, normaliza con Pillow y guarda el logo del consultorio en formato PNG."""
    content_type = (file.content_type or "").lower().strip()
    if content_type not in ALLOWED_LOGO_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato no permitido. Sube una imagen PNG, JPG o WEBP.",
        )

    raw_bytes = await file.read(MAX_LOGO_BYTES + 1)
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo de imagen está vacío.",
        )
    if len(raw_bytes) > MAX_LOGO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="El logo no puede superar los 2 MB.",
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as opened_img:
            img = ImageOps.exif_transpose(opened_img)
            has_alpha = img.mode in ("RGBA", "LA", "PA") or (
                img.mode == "P" and "transparency" in img.info
            )
            img = img.convert("RGBA" if has_alpha else "RGB")

            if img.width > MAX_LOGO_WIDTH_PX:
                target_height = max(
                    1, round(img.height * (MAX_LOGO_WIDTH_PX / img.width))
                )
                img = img.resize(
                    (MAX_LOGO_WIDTH_PX, target_height),
                    Image.Resampling.LANCZOS,
                )

            LOGOS_DIR.mkdir(parents=True, exist_ok=True)
            new_filename = f"user_{current_user.id}_{uuid.uuid4().hex[:12]}.png"
            target_path = LOGOS_DIR / new_filename
            img.save(target_path, format="PNG", optimize=True)
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo subido no es una imagen válida o está dañado.",
        ) from exc

    previous_logo = current_user.clinic_logo_path
    current_user.clinic_logo_path = new_filename
    db.commit()
    db.refresh(current_user)

    if previous_logo and previous_logo != new_filename:
        _remove_logo_file(previous_logo)

    return _to_profile_response(current_user)


@router.delete("/logo", response_model=ProfileResponse)
def delete_clinic_logo(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Elimina el logo actual del consultorio tanto del disco como del perfil."""
    previous_logo = current_user.clinic_logo_path
    current_user.clinic_logo_path = None
    db.commit()
    db.refresh(current_user)

    if previous_logo:
        _remove_logo_file(previous_logo)

    return _to_profile_response(current_user)


@router.get("/logo/{filename}")
def get_clinic_logo(filename: str):
    """Sirve el archivo de logo de forma segura evitando path traversal."""
    logo_path = resolve_safe_logo_path(filename)
    if logo_path is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Logo no encontrado",
        )

    return FileResponse(
        path=logo_path,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=3600"},
    )
