import re
from pathlib import Path

# Directorio raíz de archivos subidos (/app/uploads dentro de Docker)
UPLOADS_DIR = Path(__file__).resolve().parents[2] / "uploads"
LOGOS_DIR = UPLOADS_DIR / "logos"

SAFE_FILENAME_RE = re.compile(r"^[a-zA-Z0-9_.-]+$")


def resolve_safe_logo_path(filename: str | None) -> Path | None:
    """Valida el nombre del archivo contra path traversal y retorna su ruta si existe."""
    if not filename or not isinstance(filename, str):
        return None
    if not SAFE_FILENAME_RE.fullmatch(filename):
        return None
    if Path(filename).name != filename or ".." in filename:
        return None

    base_dir = LOGOS_DIR.resolve()
    candidate = (base_dir / filename).resolve()
    if candidate.parent != base_dir or not candidate.is_file():
        return None
    return candidate


def build_logo_url(filename: str | None) -> str | None:
    """Devuelve la ruta pública bajo /api/v1 solo cuando el logo existe en disco."""
    if resolve_safe_logo_path(filename) is None:
        return None
    return f"/api/v1/profile/logo/{filename}"
