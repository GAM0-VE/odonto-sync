from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ClinicalDocumentCreate(BaseModel):
    """Esquema de entrada para crear una receta médica o consentimiento informado."""

    doc_type: Literal["prescription", "consent"]
    title: str = Field(..., min_length=2, max_length=180)
    content: str = Field(..., min_length=3)

    @field_validator("title", "content", mode="before")
    @classmethod
    def strip_text(cls, value: str) -> str:
        if not isinstance(value, str):
            raise ValueError("El campo debe ser una cadena de texto.")
        return value.strip()


class ClinicalDocumentResponse(BaseModel):
    """Esquema de salida para documentos clínicos guardados."""

    id: int
    user_id: int
    patient_id: int
    doc_type: str
    title: str
    content: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
