import { useState } from 'react'
import { AlertCircle, X } from 'lucide-react'
import { createTemplate, updateTemplate } from '../services/templateService'
import { extractApiError } from '../utils/errorMessages'

const SUGGESTED_CATEGORIES = [
  'Cirugía',
  'Prevención',
  'Higiene',
  'Estética',
  'Endodoncia',
  'Ortodoncia',
]

function getInitialState(template) {
  if (!template) {
    return {
      title: '',
      category: '',
      content: '',
    }
  }

  return {
    title: template.title || '',
    category: template.category || '',
    content: template.content || '',
  }
}

export function TemplateFormModal({ isOpen, onClose, onSaved, template = null }) {
  const isEditing = Boolean(template)

  const [formValues, setFormValues] = useState(() => getInitialState(template))
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  if (!isOpen) {
    return null
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormValues((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    if (formValues.title.trim().length < 2) {
      setErrorMessage('El título debe tener al menos 2 caracteres.')
      return
    }

    if (formValues.content.trim().length < 5) {
      setErrorMessage('El contenido de la plantilla debe tener al menos 5 caracteres.')
      return
    }

    setIsSubmitting(true)

    try {
      const payload = {
        title: formValues.title.trim(),
        category: formValues.category.trim() || null,
        content: formValues.content.trim(),
      }

      const saved = isEditing
        ? await updateTemplate(template.id, payload)
        : await createTemplate(payload)

      onSaved(saved)
      onClose()
    } catch (error) {
      setErrorMessage(
        extractApiError(error, 'No se pudo guardar la plantilla.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="template-modal-title">
            {isEditing ? 'Editar plantilla' : 'Nueva plantilla de indicaciones'}
          </h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Cerrar ventana"
            disabled={isSubmitting}
          >
            <X size={18} />
          </button>
        </div>

        {errorMessage && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="template-title">Título *</label>
              <input
                id="template-title"
                name="title"
                type="text"
                className="field-input"
                placeholder="Ej. Cuidados Post-Extracción"
                value={formValues.title}
                onChange={handleChange}
                minLength={2}
                maxLength={120}
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="form-group">
              <label htmlFor="template-category">Categoría</label>
              <input
                id="template-category"
                name="category"
                type="text"
                list="template-category-suggestions"
                className="field-input"
                placeholder="Cirugía, Higiene, Estética..."
                value={formValues.category}
                onChange={handleChange}
                maxLength={80}
                disabled={isSubmitting}
              />
              <datalist id="template-category-suggestions">
                {SUGGESTED_CATEGORIES.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="template-content">Contenido de indicaciones *</label>
            <textarea
              id="template-content"
              name="content"
              className="field-textarea field-textarea-lg"
              placeholder="Escribe aquí las indicaciones claras para el paciente..."
              value={formValues.content}
              onChange={handleChange}
              minLength={5}
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Guardando...'
                : isEditing
                  ? 'Guardar cambios'
                  : 'Crear plantilla'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
