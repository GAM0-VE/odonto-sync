from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.database import get_db
from app.models.user import User
from app.schemas.auth import Token, UserRegister, UserResponse

router = APIRouter(prefix="/api/v1/auth", tags=["Autenticación"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_user(payload: UserRegister, db: Session = Depends(get_db)):
    """Registra un nuevo odontólogo normalizando el correo y validando duplicados."""
    email_normalizado = payload.email.strip().lower()

    existing_user = db.query(User).filter(User.email == email_normalizado).first()
    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una cuenta registrada con este correo electrónico",
        )

    new_user = User(
        full_name=payload.full_name.strip(),
        email=email_normalizado,
        hashed_password=hash_password(payload.password),
        specialty=payload.specialty.strip() if payload.specialty else None,
        clinic_name=payload.clinic_name.strip() if payload.clinic_name else None,
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una cuenta registrada con este correo electrónico",
        ) from exc

    return new_user


@router.post("/login", response_model=Token)
def login_user(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """Autentica al odontólogo mediante formulario OAuth2 y emite un token JWT."""
    email_normalizado = form_data.username.strip().lower()
    user = db.query(User).filter(User.email == email_normalizado).first()

    if user is None or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales inválidas",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(subject=user.id)
    return Token(access_token=access_token, token_type="bearer")


@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: User = Depends(get_current_user)):
    """Devuelve el perfil del odontólogo autenticado actual."""
    return current_user
