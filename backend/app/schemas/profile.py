from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def _clean_optional_str(value: str | None) -> str | None:
    """Normaliza cadenas opcionales eliminando espacios y convirtiendo vacíos en None."""
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError("El valor debe ser una cadena de texto.")
    cleaned = value.strip()
    return cleaned or None


class ProfileResponse(BaseModel):
    """Esquema completo del perfil del odontólogo e identidad del consultorio."""

    id: int
    full_name: str
    email: EmailStr
    specialty: str | None = None
    clinic_name: str | None = None
    clinic_phone: str | None = None
    clinic_email: EmailStr | None = None
    clinic_address: str | None = None
    clinic_logo_path: str | None = None
    logo_url: str | None = None
    license_label: str | None = None
    license_number: str | None = None
    currency_symbol: str = "$"
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProfileUpdate(BaseModel):
    """Esquema de actualización parcial de la identidad del consultorio."""

    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    specialty: str | None = Field(default=None, max_length=100)
    clinic_name: str | None = Field(default=None, max_length=150)
    clinic_phone: str | None = Field(default=None, max_length=40)
    clinic_email: EmailStr | None = None
    clinic_address: str | None = Field(default=None, max_length=255)
    license_label: str | None = Field(default=None, max_length=60)
    license_number: str | None = Field(default=None, max_length=80)
    currency_symbol: str | None = Field(default=None, min_length=1, max_length=10)

    @field_validator("full_name", mode="before")
    @classmethod
    def clean_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError("El nombre completo debe ser una cadena de texto.")
        return value.strip()

    @field_validator("currency_symbol", mode="before")
    @classmethod
    def clean_currency_symbol(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError("El símbolo de moneda debe ser una cadena de texto.")
        return value.strip()

    @field_validator(
        "specialty",
        "clinic_name",
        "clinic_phone",
        "clinic_email",
        "clinic_address",
        "license_label",
        "license_number",
        mode="before",
    )
    @classmethod
    def clean_optional_fields(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)
