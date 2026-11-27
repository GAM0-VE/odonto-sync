from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class TemplateCreate(BaseModel):
    """Esquema de entrada para crear una plantilla de indicaciones post-tratamiento."""

    title: str = Field(..., min_length=2, max_length=120)
    category: str | None = Field(default=None, max_length=80)
    content: str = Field(..., min_length=5)


class TemplateUpdate(BaseModel):
    """Esquema de actualización parcial de una plantilla existente."""

    title: str | None = Field(default=None, min_length=2, max_length=120)
    category: str | None = Field(default=None, max_length=80)
    content: str | None = Field(default=None, min_length=5)


class TemplateResponse(BaseModel):
    """Esquema de salida para plantillas de indicaciones."""

    id: int
    user_id: int
    title: str
    category: str | None = None
    content: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
