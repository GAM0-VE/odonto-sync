from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserRegister(BaseModel):
    """Esquema de entrada para registrar al odontólogo en el sistema."""

    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8)
    specialty: Optional[str] = Field(default=None, max_length=100)
    clinic_name: Optional[str] = Field(default=None, max_length=150)


class UserResponse(BaseModel):
    """Esquema de salida del odontólogo sin exponer contraseña ni tokens privados."""

    id: int
    full_name: str
    email: EmailStr
    specialty: Optional[str] = None
    clinic_name: Optional[str] = None
    clinic_phone: Optional[str] = None
    clinic_email: Optional[EmailStr] = None
    clinic_address: Optional[str] = None
    clinic_logo_path: Optional[str] = None
    license_label: Optional[str] = None
    license_number: Optional[str] = None
    currency_symbol: str = "$"
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    """Esquema de respuesta con el token de acceso Bearer."""

    access_token: str
    token_type: str = "bearer"
