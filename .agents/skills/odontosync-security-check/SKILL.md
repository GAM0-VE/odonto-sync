---
name: odontosync-security-check
description: Usar al crear o auditar routers de FastAPI, endpoints de archivos/uploads, autenticación JWT, integraciones de correo/calendario o variables de entorno en OdontoSync.
---

# Auditoría de Seguridad y Aislamiento Multiusuario

1. **Aislamiento estricto por usuario (`current_user.id`):**
   - Cada endpoint protegido debe depender de `get_current_user`.
   - Toda consulta (`GET` lista, `GET` detalle, `PATCH`, `DELETE`, descarga PDF o envío de correo) sobre `Patient`, `ClinicalRecord`, `Appointment`, `InstructionTemplate` o `ClinicalDocument` debe verificar `user_id == current_user.id`.
   - En operaciones que reciben un `patient_id` (crear cita, crear evolución, crear documento, consultar anamnesis), valida siempre que ese paciente pertenezca a `current_user.id` antes de leer o escribir.
   - Devuelve `404 Not Found` (nunca `403` ni el objeto) cuando un ID pertenece a otro usuario para evitar enumeración de registros.

2. **Seguridad en subida y lectura de archivos (logos / adjuntos):**
   - Valida el MIME type permitido y el tamaño máximo (ej. 2 MB para logos) leyendo los bytes antes de guardar.
   - Reprocesa imágenes con `Pillow` para descartar archivos maliciosos disfrazados de imagen y guarda con nombres generados por UUID (`user_{id}_{uuid}.png`), nunca con el `filename` original del cliente.
   - En endpoints `GET` de archivos, valida el nombre con regex estricta `^[a-zA-Z0-9_.-]+$` y resuelve la ruta dentro del directorio base para impedir *path traversal* (`../`).

3. **Consultas, correos y secretos:**
   - Usa exclusivamente ORM de SQLAlchemy o consultas parametrizadas; jamás interpoles variables del usuario dentro de strings SQL.
   - En `email_service.py`, prioriza `clinic_email` (con respaldo en `doctor.email`) en la cabecera `Reply-To` y evita exponer diagnósticos sensibles en asuntos de correo o títulos públicos del feed `.ics`.
   - Confirma que `.env` y `backend/uploads/` permanezcan ignorados en `.gitignore` y que `.env.example` no contenga contraseñas ni tokens reales.
