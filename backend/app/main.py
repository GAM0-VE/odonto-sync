from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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


@app.get("/health", tags=["Sistema"])
def health_check():
    """Endpoint básico de verificación de estado del backend."""
    return {"status": "ok", "service": "OdontoSync Backend"}
