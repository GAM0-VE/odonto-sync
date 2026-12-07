from datetime import datetime
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

# 32 piezas dentales permanentes de la nomenclatura FDI adulto
VALID_ADULT_FDI_TEETH: tuple[int, ...] = (
    *range(11, 19),
    *range(21, 29),
    *range(31, 39),
    *range(41, 49),
)
VALID_ADULT_FDI_TEETH_SET: frozenset[int] = frozenset(VALID_ADULT_FDI_TEETH)

SURFACE_KEYS: tuple[str, ...] = (
    "occlusal",
    "mesial",
    "distal",
    "vestibular",
    "lingual",
)

SurfaceState = Literal["healthy", "caries", "restoration"]
ToothStatus = Literal["healthy", "missing", "extraction"]


class ToothSurfaces(BaseModel):
    """Estado clínico independiente de cada una de las 5 caras de la pieza dental."""

    occlusal: SurfaceState = "healthy"
    mesial: SurfaceState = "healthy"
    distal: SurfaceState = "healthy"
    vestibular: SurfaceState = "healthy"
    lingual: SurfaceState = "healthy"

    def is_all_healthy(self) -> bool:
        """Indica si las 5 caras se encuentran completamente sanas."""
        return all(
            getattr(self, key) == "healthy"
            for key in SURFACE_KEYS
        )


class OdontogramToothUpdate(BaseModel):
    """Esquema de entrada para registrar o actualizar el estado clínico de una pieza FDI."""

    tooth_status: ToothStatus = "healthy"
    has_crown: bool = False
    has_endodontics: bool = False
    surfaces: ToothSurfaces = Field(default_factory=ToothSurfaces)
    notes: str | None = None

    @field_validator("notes", mode="before")
    @classmethod
    def normalize_notes(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError("Las notas deben ser una cadena de texto.")
        cleaned = value.strip()
        return cleaned or None

    @model_validator(mode="after")
    def enforce_missing_coherence(self) -> "OdontogramToothUpdate":
        """Si la pieza está ausente, limpia automáticamente corona, endodoncia y caras."""
        if self.tooth_status == "missing":
            self.has_crown = False
            self.has_endodontics = False
            self.surfaces = ToothSurfaces()
        return self

    def is_completely_healthy(self) -> bool:
        """Determina si la pieza no posee hallazgos ni notas (regla de almacenamiento disperso)."""
        return (
            self.tooth_status == "healthy"
            and not self.has_crown
            and not self.has_endodontics
            and self.surfaces.is_all_healthy()
            and self.notes is None
        )


class OdontogramBatchItem(OdontogramToothUpdate):
    """Elemento individual dentro de una actualización por lote del odontograma."""

    tooth_number: int

    @field_validator("tooth_number")
    @classmethod
    def validate_fdi_tooth_number(cls, value: int) -> int:
        if value not in VALID_ADULT_FDI_TEETH_SET:
            raise ValueError(
                "Pieza dental FDI inválida. Usa numeración adulta válida (11-18, 21-28, 31-38, 41-48)."
            )
        return value


class OdontogramBatchUpdate(BaseModel):
    """Lote transaccional de piezas dentales para guardar múltiples cambios en un viaje."""

    teeth: list[OdontogramBatchItem]

    @model_validator(mode="after")
    def ensure_unique_teeth(self) -> "OdontogramBatchUpdate":
        seen: set[int] = set()
        for item in self.teeth:
            if item.tooth_number in seen:
                raise ValueError(
                    f"La pieza dental {item.tooth_number} está duplicada en el mismo envío."
                )
            seen.add(item.tooth_number)
        return self


class OdontogramToothResponse(BaseModel):
    """Representación serializada de una pieza dental con hallazgos guardados."""

    id: int
    tooth_number: int
    tooth_status: ToothStatus
    has_crown: bool
    has_endodontics: bool
    surfaces: ToothSurfaces
    notes: str | None = None
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @field_validator("surfaces", mode="before")
    @classmethod
    def normalize_surfaces_dict(cls, value: object) -> dict[str, str]:
        if isinstance(value, ToothSurfaces):
            return value.model_dump()
        raw = value if isinstance(value, dict) else {}
        return {key: raw.get(key, "healthy") for key in SURFACE_KEYS}


class OdontogramSummary(BaseModel):
    """Conteo agregado de hallazgos y tratamientos en el odontograma del paciente."""

    total_findings: int = 0
    caries_teeth: int = 0
    restoration_teeth: int = 0
    missing_teeth: int = 0
    extraction_teeth: int = 0
    crown_teeth: int = 0
    endodontics_teeth: int = 0


class OdontogramResponse(BaseModel):
    """Respuesta unificada del odontograma completo de un paciente."""

    patient_id: int
    updated_at: datetime | None = None
    summary: OdontogramSummary
    teeth: list[OdontogramToothResponse]
