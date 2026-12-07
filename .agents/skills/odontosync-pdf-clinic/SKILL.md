---
name: odontosync-pdf-clinic
description: Usar al crear, refactorizar o depurar generadores de PDF clínicos (indicaciones, recetas, consentimientos, historias clínicas o presupuestos) en backend/app/services/clinical_document_service.py.
---

# Estándar de Documentos PDF Clínicos (`fpdf2`)

1. **Identidad agnóstica al país:**
   - Todo documento PDF debe construirse sobre la clase base del consultorio (`ClinicBasePDF`) cuando exista, inyectando automáticamente: logo del consultorio (si existe en disco), nombre de la clínica, nombre del odontólogo, credencial configurable (`license_label` + `license_number`, sin atar textos fijos a un solo país), datos de contacto y numeración de páginas (`alias_nb_pages()`).
   - Si el logo no existe o el archivo falta en disco, degrada limpiamente sin lanzar excepción ni romper la generación del PDF.

2. **Privacidad clínica estricta:**
   - **Nunca** imprimas `technical_notes` (notas técnicas privadas) en PDFs destinados al paciente (indicaciones, recetas, consentimientos o presupuestos).
   - En la exportación de Historia Clínica completa, incluye `technical_notes` **únicamente** cuando el parámetro explícito `include_technical_notes=True` sea enviado por el odontólogo.

3. **Datos del paciente y formato en español:**
   - Incluye la edad calculada del paciente junto a `birth_date` usando `ZoneInfo(settings.CLINIC_TIMEZONE)`.
   - Conserva y verifica la codificación compatible con tildes, `ñ`, `¿`, `¡` y símbolos de moneda (`$`, `Bs`, etc.) según el método de fuentes/sanitización activo en `clinical_document_service.py` para evitar errores `UnicodeEncodeError` en `fpdf2`.
   - Usa `multi_cell` con márgenes y saltos de página automáticos (`set_auto_page_break(auto=True, margin=...)`) para evitar texto cortado o superpuesto en recetas y evoluciones largas.

4. **Entrega HTTP y OpenAPI:**
   - Devuelve siempre `Response(content=pdf_bytes, media_type="application/pdf", headers={"Content-Disposition": 'attachment; filename="..."'})` sanitizando el nombre del archivo.
   - Documenta `responses={200: {"content": {"application/pdf": {"schema": {"type": "string", "format": "binary"}}}}}` en FastAPI para descarga directa en Swagger.

5. **Validación:**
   - Verifica sintaxis con `python -m py_compile` sobre los archivos modificados.
