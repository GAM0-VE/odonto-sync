import sys
from logging.config import fileConfig
from pathlib import Path

from alembic import context
from sqlalchemy import engine_from_config, pool

# Asegura que el directorio raíz del backend (/app) esté en sys.path
BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

# Importa configuración dinámica y modelos para habilitar --autogenerate
from app.core.config import settings  # noqa: E402
from app.db.database import Base  # noqa: E402
import app.models  # noqa: E402, F401

# Objeto de configuración de Alembic proveniente de alembic.ini
config = context.config

# Escapa '%' porque ConfigParser interpreta '%' como interpolación de variables
config.set_main_option("sqlalchemy.url", settings.DATABASE_URL.replace("%", "%%"))

# Configuración de logging si está definida en alembic.ini
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Metadatos objetivo que Alembic comparará contra la base de datos
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Ejecuta migraciones en modo offline (generando SQL sin conexión activa)."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Ejecuta migraciones en modo online conectándose directamente a MySQL."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
