from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.database import get_db
from app.routers.appointments import router as appointments_router
from app.routers.auth import router as auth_router
from app.routers.clinical_documents import router as clinical_documents_router
from app.routers.clinical_records import router as clinical_records_router
from app.routers.integrations import router as integrations_router
from app.routers.odontogram import router as odontogram_router
from app.routers.patients import router as patients_router
from app.routers.profile import router as profile_router
from app.routers.templates import router as templates_router
from app.services.reminder_scheduler import start_scheduler, stop_scheduler


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Gestiona el arranque y apagado seguro del motor de recordatorios APScheduler."""
    start_scheduler()
    try:
        yield
    finally:
        stop_scheduler()


# Instancia principal de la aplicación OdontoSync
app = FastAPI(title="OdontoSync API", lifespan=lifespan)

# Configuración de CORS para permitir peticiones desde el frontend en desarrollo y producción
allowed_origins = list(
    {
        settings.FRONTEND_URL.rstrip("/"),
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    }
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Registro de routers de la API v1
app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(patients_router)
app.include_router(odontogram_router)
app.include_router(clinical_documents_router)
app.include_router(templates_router)
app.include_router(clinical_records_router)
app.include_router(appointments_router)
app.include_router(integrations_router)


@app.get("/health", tags=["Sistema"])
def health_check():
    """Endpoint básico de verificación de estado del backend."""
    return {"status": "ok", "service": "OdontoSync"}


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
