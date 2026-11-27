import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, Lock, Sparkles, X } from 'lucide-react'
import { CustomSelect } from './CustomSelect'
import {
  createClinicalRecord,
  updateClinicalRecord,
} from '../services/clinicalRecordService'
import { getTemplates, seedDefaultTemplates } from '../services/templateService'
import { formatLocalDateTimePayload, parseLocalDateTime } from '../utils/appointmentUtils'
import { extractApiError } from '../utils/errorMessages'

function toLocalDateTimeValue(dateInput) {
  const date = dateInput ? parseLocalDateTime(dateInput) : new Date()
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function getInitialRecordState(record, initialProcedure, initialVisitDate) {
  if (!record) {
    return {
      visit_date: toLocalDateTimeValue(initialVisitDate),
      tooth_number: '',
      procedure_performed: initialProcedure || '',
      technical_notes: '',
      patient_diagnosis: '',
      care_instructions: '',
    }
  }

  return {
    visit_date: toLocalDateTimeValue(record.visit_date),
    tooth_number: record.tooth_number || '',
    procedure_performed: record.procedure_performed || '',
    technical_notes: record.technical_notes || '',
    patient_diagnosis: record.patient_diagnosis || '',
    care_instructions: record.care_instructions || '',
  }
}

export function ClinicalRecordFormModal({
  isOpen,
  onClose,
  onSaved,
  patientId,
  record = null,
  appointmentId = null,
  initialProcedure = '',
  initialVisitDate = null,
}) {
  const isEditing = Boolean(record)

  const [formValues, setFormValues] = useState(() =>
    getInitialRecordState(record, initialProcedure, initialVisitDate),
  )
  const [templates, setTemplates] = useState([])
  const [loadingTemplates, setLoadingTemplates] = useState(true)
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [seedingTemplates, setSeedingTemplates] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (!isOpen) return
    let isMounted = true

    getTemplates()
      .then((list) => {
        if (isMounted) {
          setTemplates(Array.isArray(list) ? list : [])
        }
      })
      .catch(() => {
        // Si falla la carga de plantillas, el formulario sigue siendo totalmente funcional
      })
      .finally(() => {
        if (isMounted) {
          setLoadingTemplates(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [isOpen])

  if (!isOpen) {
    return null
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormValues((prev) => ({ ...prev, [name]: value }))
  }

  const handleApplyTemplate = () => {
    if (!selectedTemplateId) return
    const selected = templates.find(
      (item) => String(item.id) === String(selectedTemplateId),
    )
    if (!selected) return

    setFormValues((prev) => {
      const current = prev.care_instructions.trim()
      const nextContent = current
        ? `${current}\n\n${selected.content}`
        : selected.content
      return { ...prev, care_instructions: nextContent }
    })
  }

  const handleQuickSeedTemplates = async () => {
    setSeedingTemplates(true)
    try {
      const list = await seedDefaultTemplates()
      setTemplates(Array.isArray(list) ? list : [])
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudieron cargar las plantillas recomendadas.',
        ),
      )
    } finally {
      setSeedingTemplates(false)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    if (formValues.procedure_performed.trim().length < 2) {
      setErrorMessage(
        'El procedimiento realizado debe tener al menos 2 caracteres.',
      )
      return
    }

    setIsSubmitting(true)

    try {
      const visitDatePayload = formValues.visit_date
        ? `${formValues.visit_date}:00`
        : formatLocalDateTimePayload(new Date())

      const commonFields = {
        visit_date: visitDatePayload,
        tooth_number: formValues.tooth_number.trim() || null,
        procedure_performed: formValues.procedure_performed.trim(),
        technical_notes: formValues.technical_notes.trim() || null,
        patient_diagnosis: formValues.patient_diagnosis.trim() || null,
        care_instructions: formValues.care_instructions.trim() || null,
      }

      const saved = isEditing
        ? await updateClinicalRecord(record.id, commonFields)
        : await createClinicalRecord({
            patient_id: Number(patientId),
            appointment_id: appointmentId ?? null,
            ...commonFields,
          })

      onSaved(saved)
      onClose()
    } catch (error) {
      setErrorMessage(
        extractApiError(error, 'No se pudo guardar la evolución clínica.'),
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
      aria-labelledby="record-modal-title"
    >
      <div className="modal-card modal-card-lg">
        <div className="modal-header">
          <h2 id="record-modal-title">
            {isEditing ? 'Editar evolución clínica' : 'Nueva evolución clínica'}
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
          {/* Bloque 1: Registro Clínico Interno */}
          <div className="record-form-block">
            <div className="record-block-header">
              <h3>1. Registro Clínico (Interno)</h3>
              <span className="private-pill">
                <Lock size={12} aria-hidden="true" />
                Uso clínico privado
              </span>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="rec-visit-date">Fecha y hora de consulta *</label>
                <input
                  id="rec-visit-date"
                  name="visit_date"
                  type="datetime-local"
                  className="field-input"
                  value={formValues.visit_date}
                  onChange={handleChange}
                  required
                  disabled={isSubmitting}
                />
              </div>

              <div className="form-group">
                <label htmlFor="rec-tooth">Pieza dental (FDI)</label>
                <input
                  id="rec-tooth"
                  name="tooth_number"
                  type="text"
                  className="field-input"
                  placeholder="Ej. 16, 48, General"
                  maxLength={20}
                  value={formValues.tooth_number}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="rec-procedure">Procedimiento realizado *</label>
              <input
                id="rec-procedure"
                name="procedure_performed"
                type="text"
                className="field-input"
                placeholder="Ej. Exodoncia simple, Restauración con resina, Profilaxis..."
                minLength={2}
                maxLength={200}
                value={formValues.procedure_performed}
                onChange={handleChange}
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="form-group">
              <div className="label-with-badge">
                <label htmlFor="rec-technical-notes">
                  Notas técnicas internas
                </label>
                <span className="private-pill">
                  <Lock size={12} aria-hidden="true" />
                  Privado: no aparece en el PDF ni en WhatsApp
                </span>
              </div>
              <textarea
                id="rec-technical-notes"
                name="technical_notes"
                className="field-textarea"
                placeholder="Anestésico utilizado, técnica, materiales, evolución técnica..."
                value={formValues.technical_notes}
                onChange={handleChange}
                disabled={isSubmitting}
              />
            </div>
          </div>

          {/* Bloque 2: Resumen e Indicaciones para el Paciente */}
          <div className="record-form-block record-block-patient">
            <div className="record-block-header">
              <h3>2. Resumen e Indicaciones para el Paciente</h3>
            </div>

            <div className="form-group">
              <label htmlFor="rec-diagnosis">Diagnóstico / ¿Qué presenta?</label>
              <textarea
                id="rec-diagnosis"
                name="patient_diagnosis"
                className="field-textarea"
                placeholder="Explicación clara para el paciente (ej. Caries profunda en molar inferior derecho...)"
                value={formValues.patient_diagnosis}
                onChange={handleChange}
                disabled={isSubmitting}
              />
            </div>

            <div className="template-picker-box">
              <span className="template-picker-label">
                <Sparkles size={14} aria-hidden="true" />
                Plantilla rápida de indicaciones
              </span>

              {loadingTemplates ? (
                <span className="field-hint">Cargando plantillas...</span>
              ) : templates.length > 0 ? (
                <div className="template-picker-controls">
                  <CustomSelect
                    value={selectedTemplateId}
                    onChange={(nextId) => setSelectedTemplateId(nextId)}
                    disabled={isSubmitting}
                    ariaLabel="Seleccionar plantilla rápida"
                    placeholder="Selecciona una plantilla para insertar..."
                    options={templates.map((tpl) => ({
                      value: String(tpl.id),
                      label: `${tpl.category ? `[${tpl.category}] ` : ''}${tpl.title}`,
                    }))}
                  />
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={handleApplyTemplate}
                    disabled={!selectedTemplateId || isSubmitting}
                  >
                    {formValues.care_instructions.trim()
                      ? 'Agregar texto'
                      : 'Usar plantilla'}
                  </button>
                </div>
              ) : (
                <div className="template-empty-inline">
                  <span className="field-hint">
                    Aún no tienes plantillas guardadas.
                  </span>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-icon-sm"
                      onClick={handleQuickSeedTemplates}
                      disabled={seedingTemplates || isSubmitting}
                    >
                      {seedingTemplates
                        ? 'Cargando...'
                        : 'Cargar 5 recomendadas'}
                    </button>
                    <Link to="/templates" className="btn-icon-sm">
                      Ir a Plantillas
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="rec-instructions">Indicaciones y cuidados</label>
              <textarea
                id="rec-instructions"
                name="care_instructions"
                className="field-textarea field-textarea-lg"
                placeholder="Cuidados post-tratamiento, dieta, higiene, signos de alarma..."
                value={formValues.care_instructions}
                onChange={handleChange}
                disabled={isSubmitting}
              />
            </div>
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
                  : 'Guardar evolución'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
