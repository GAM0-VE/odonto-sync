from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.routers.appointments import router as appointments_router
from app.routers.auth import router as auth_router
from app.routers.clinical_records import router as clinical_records_router
from app.routers.patients import router as patients_router
from app.routers.templates import router as templates_router

# Instancia inicial de la aplicación OdontoSync
app = FastAPI(title="OdontoSync API")

# Configuración de CORS para permitir peticiones desde el frontend en Vite
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Registro de routers de la API v1
app.include_router(auth_router)
app.include_router(patients_router)
app.include_router(templates_router)
app.include_router(clinical_records_router)
app.include_router(appointments_router)


@app.get("/health", tags=["Sistema"])
def health_check():
    """Endpoint básico de verificación de estado del backend."""
    return {"status": "ok", "service": "OdontoSync Backend"}


@app.get("/health/db", tags=["Sistema"])
def database_health_check(db: Session = Depends(get_db)):
    """Verifica la conectividad activa entre FastAPI y MySQL ejecutando SELECT 1."""
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected"}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Error de conexión con la base de datos: {exc}",
        ) from exc
