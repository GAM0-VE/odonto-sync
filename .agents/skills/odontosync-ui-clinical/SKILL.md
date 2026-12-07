---
name: odontosync-ui-clinical
description: Usar al crear o modificar páginas, modales, formularios, estilos CSS o textos visibles al usuario en frontend/src de OdontoSync.
---

# Estándar de Interfaz Clínica de OdontoSync

1. **Microcopy clínico (cero jerga técnica):**
   - Escribe todos los textos en español claro, profesional y cercano a un odontólogo.
   - Prohibido mostrar palabras como `JWT`, `FastAPI`, `MySQL`, `SMTP`, `APScheduler`, `backend`, `API`, `endpoint`, `token`, `localhost` técnico o `blob` en pantallas, tooltips o mensajes de error.
   - Los errores de red deben redactarse de forma natural (ej.: *"No se pudo conectar con el servidor. Intenta nuevamente en unos segundos."*).

2. **Controles de formulario unificados:**
   - Prohibido introducir `<select>` nativos: usa siempre `CustomSelect`.
   - Prohibido introducir `<input type="date">` nativos: usa siempre `CustomDatePicker`.
   - Cualquier popover o menú flotante dentro de modales con scroll debe usar `createPortal` hacia `document.body` con posicionamiento inteligente para evitar recortes.

3. **Temas y coherencia visual:**
   - Usa únicamente las variables definidas en `frontend/src/styles/theme.css`. Nunca fijes colores hexadecimales crudos que rompan el modo oscuro o alguna de las 4 paletas de color.
   - Respeta la visibilidad del banner `DemoBanner.jsx` cuando `import.meta.env.VITE_DEMO_MODE === "true"`.

4. **Convenciones clínicas en pantalla:**
   - Muestra siempre la **edad calculada** (`calculateAge` de `frontend/src/utils/dateUtils.js`) junto a la fecha de nacimiento en listados, cabecera del paciente y formularios.
   - Muestra el **Motivo de consulta** (`consultation_reason`) visible en la ficha del paciente.
   - En formularios y tarjetas de evoluciones clínicas, respeta el orden: **1. Diagnóstico → 2. Nota técnica (marcada claramente como privada / uso interno) → 3. Indicaciones para el paciente**, con listado siempre en orden **descendente** (más reciente primero).

5. **Cierre obligatorio:**
   - No agregues librerías nuevas a `package.json` salvo instrucción explícita.
   - Ejecuta `npm run lint` (`oxlint`) dentro de `frontend/` y entrega con **0 errores y 0 advertencias**.
