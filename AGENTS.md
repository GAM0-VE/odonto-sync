# AGENTS.md — Guía de Ingeniería para OdontoSync

**Language:** Always use Spanish for explanations, PR descriptions, commit suggestions, and code comments.

## 1. Descripción del proyecto
**OdontoSync** es una aplicación web full-stack de gestión odontológica (actualmente en transición de MVP v1.0.x hacia SaaS para consultorios en Venezuela y LATAM).

* **Frontend:** React + Vite 8 (`frontend/`), Node 22 en producción, `lucide-react`, CSS propio con variables en `frontend/src/styles/theme.css`, linter `oxlint` (`npm run lint`).
* **Backend:** Python 3.12+ + FastAPI (`backend/`), SQLAlchemy, Alembic, MySQL 8 (`pymysql`), JWT, `fpdf2`, APScheduler + SMTP, sincronización de agenda `.ics` y enlaces WhatsApp (`wa.me`).
* **Infraestructura:** Docker Compose local (`docker-compose.yml`) y despliegue en VPS con `docker-compose.prod.yml` + `Caddyfile` + `frontend/Dockerfile.prod`.

## 2. Flujo clínico y reglas de dominio
Respeta siempre el flujo real del consultorio:
1. **Registro de paciente:** incluye fecha de nacimiento (con edad calculada visible en interfaz y PDF) y **Motivo de consulta** (`consultation_reason`).
2. **Anamnesis:** antecedentes con alertas médicas destacadas.
3. **Evoluciones clínicas:** siempre ordenadas de forma **descendente** (`created_at DESC, id DESC`) y estructuradas en este orden exacto:
   1. **Diagnóstico**
   2. **Nota técnica (privada / uso interno)** — **NUNCA** exponerla en PDFs para el paciente ni en mensajes de WhatsApp.
   3. **Indicaciones para el paciente**
4. **Agenda e integraciones:** validación anti-solapamiento, feed `.ics` y recordatorios automáticos con `Reply-To` hacia el correo del consultorio/odontólogo.

## 3. Reglas innegociables de código

### Backend (`backend/`)
* **Aislamiento estricto por usuario:** Todo recurso (`patients`, `clinical_records`, `appointments`, `templates`, documentos y estadísticas) debe filtrar y validar pertenencia por `user_id == current_user.id`. Si el recurso existe pero pertenece a otro usuario, devuelve `404` (nunca `403` ni datos parciales).
* **Columna de documento del paciente:** Se llama `document_id` (no `cedula`) y su unicidad es compuesta por usuario (`uq_patients_user_document_id` sobre `(user_id, document_id)`).
* **APScheduler:** En producción Uvicorn corre estrictamente con `--workers 1` para no duplicar recordatorios.
* **Caddy en producción:** Solo expone `/api/*` y `/health` hacia `backend:8000`. Cualquier endpoint nuevo (incluyendo descarga de archivos/logos) debe vivir bajo `/api/v1/...`.
* **Credenciales:** Nunca leas, modifiques ni expongas valores reales de `.env`. Mantén `.env.example` únicamente con valores de ejemplo.

### Frontend (`frontend/`)
* **Lenguaje 100% clínico para el usuario final:** Prohibido mostrar jerga técnica en pantalla (`JWT`, `FastAPI`, `MySQL`, `SMTP`, `APScheduler`, `backend`, `API`, `endpoint`, `token`, `blob`).
* **Componentes obligatorios:** Nunca uses `<select>` ni `<input type="date">` nativos del navegador. Usa siempre `CustomSelect` y `CustomDatePicker`.
* **Estilos y temas:** Usa exclusivamente variables CSS de `frontend/src/styles/theme.css`. Todo componente nuevo debe verse bien en **modo claro, modo oscuro y las 4 paletas**.
* **Conexión API (`frontend/src/services/api.js`):** Mantén `import.meta.env.VITE_API_URL ?? 'http://localhost:8000'` (nunca `||`, porque en producción `VITE_API_URL=""` habilita rutas relativas bajo Caddy). Todos los servicios incluyen el prefijo `/api/v1/...`.
* **Fechas sin desfase UTC:** Usa `frontend/src/utils/dateUtils.js` (`calculateAge` y parseo local de `YYYY-MM-DD`). Muestra fechas al usuario en formato `DD/MM/AAAA`.
* **Dependencias:** No agregues paquetes nuevos a `package.json` ni `requirements.txt` sin que la tarea lo solicite explícitamente.

## 4. Comandos de verificación obligatorios
Antes de dar cualquier tarea por terminada, ejecuta y reporta el resultado de:

```bash
# Backend: validar sintaxis en archivos creados o modificados
python -m py_compile backend/app/<ruta_archivo>.py

# Frontend: linter (debe terminar con 0 errores y 0 advertencias)
cd frontend && npm run lint

# Docker (si se modificaron archivos compose)
docker compose -f docker-compose.prod.yml config -q
```

No modifiques `docker-compose.yml` de desarrollo salvo que la tarea lo indique explícitamente.

