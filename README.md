# OdontoSync

Sistema web de gestión odontológica orientado a la consulta clínica moderna: centraliza el historial de pacientes, anamnesis médica, evoluciones clínicas con hoja de indicaciones exportable, agenda sincronizada con Google Calendar y recordatorios automatizados por correo electrónico.

---

## Stack Tecnológico

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, PyMySQL, Pydantic Settings
- **Frontend:** React 19, Vite
- **Base de Datos:** MySQL 8.0
- **Infraestructura:** Docker & Docker Compose
- **Integraciones y Automatización (MVP V1.0):** Google Calendar API, APScheduler + SMTP, exportación PDF y enlaces directos `wa.me`

---

## Estructura del Proyecto

```text
odonto-sync/
├── backend/                # API FastAPI, modelos SQLAlchemy y migraciones Alembic
├── frontend/               # Aplicación SPA en React + Vite
├── docker-compose.yml      # Orquestación de MySQL, Backend y Frontend
├── .env.example            # Plantilla de variables de entorno
└── README.md
```

---

## Puesta en marcha rápida con Docker

### 1. Requisitos previos
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado y en ejecución (con WSL 2 habilitado en Windows).

### 2. Configurar variables de entorno
Crea tu archivo `.env` en la raíz del proyecto a partir de la plantilla:

```bash
cp .env.example .env
```

*(En PowerShell: `Copy-Item .env.example .env`)*

### 3. Levantar los servicios
Ejecuta desde la raíz `odonto-sync/`:

```bash
docker compose up --build
```

Una vez que los contenedores estén saludables:
- **Frontend (React + Vite):** http://localhost:5173
- **Backend (Documentación Swagger):** http://localhost:8000/docs
- **Healthcheck API:** http://localhost:8000/health
- **Healthcheck Base de Datos:** http://localhost:8000/health/db
- **MySQL (puerto expuesto en host):** `localhost:3307`

### 4. Detener los contenedores
```bash
docker compose down
```
