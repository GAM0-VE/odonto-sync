---
name: odontosync-alembic-mysql
description: Usar al crear o modificar modelos SQLAlchemy, esquemas de base de datos o migraciones de Alembic para MySQL 8 en OdontoSync.
---

# Checklist de Modelos y Migraciones Alembic (MySQL 8)

1. **Encadenamiento de revisiones:**
   - Revisa siempre la carpeta `backend/alembic/versions/` antes de crear una migración para identificar el `revision` más reciente y asignarlo exactamente en `down_revision`.
   - Nunca elimines ni alteres migraciones que ya fueron aplicadas; crea siempre una migración nueva.

2. **Compatibilidad estricta con MySQL 8:**
   - Recuerda que en MySQL las sentencias DDL no son transaccionales; evita operaciones ambiguas y declara siempre tipos explícitos con longitud en `String(N)` (MySQL rechaza `VARCHAR` sin longitud).
   - Si agregas una columna `NOT NULL` a una tabla que ya puede tener filas (como `users` o `patients`), hazlo en 3 pasos dentro de `upgrade()`:
     1. Agrega la columna con `nullable=True` (o con `server_default` apropiado).
     2. Rellena las filas existentes con SQL explícito (`op.execute(...)`).
     3. Altera la columna a `nullable=False` (especificando `existing_type=...`, obligatorio en MySQL).

3. **Unicidad y aislamiento multiusuario:**
   - Ningún campo de negocio de pacientes (como `document_id`) o catálogos debe tener `unique=True` global. Usa restricciones compuestas con `user_id` (ejemplo: `UniqueConstraint("user_id", "document_id", name="uq_patients_user_document_id")`).
   - Todas las claves foráneas hacia `users.id` o `patients.id` deben incluir índice y política `ondelete="CASCADE"` (o `SET NULL` si corresponde conservar histórico).

4. **Registro y rollback limpio:**
   - Importa cualquier modelo nuevo en `backend/app/models/__init__.py` para que SQLAlchemy y Alembic lo detecten.
   - Implementa siempre un `downgrade()` funcional en orden inverso (eliminar FKs e índices antes de eliminar columnas o tablas).

5. **Validación:**
   - Ejecuta `python -m py_compile` sobre los modelos modificados y el archivo de migración creado.
   - Indica al usuario el comando exacto para aplicar la migración en Docker (`docker compose exec backend alembic upgrade head`).
