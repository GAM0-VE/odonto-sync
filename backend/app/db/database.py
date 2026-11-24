from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings

# Motor de conexión a MySQL; pool_pre_ping evita fallos por conexiones inactivas cerradas
engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=3600,
)

# Fábrica de sesiones transaccionales para cada petición
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Clase base declarativa (SQLAlchemy 2.0) de la que heredan todos los modelos."""

    pass


def get_db() -> Generator[Session, None, None]:
    """Dependencia de FastAPI que abre una sesión de BD por petición y la cierra al finalizar."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
