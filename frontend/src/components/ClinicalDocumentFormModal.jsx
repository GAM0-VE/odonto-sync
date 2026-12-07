import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ClipboardCheck,
  FileDown,
  FileText,
  Save,
  Sparkles,
  X,
} from 'lucide-react'
import { CustomSelect } from './CustomSelect'
import {
  createPatientDocument,
  downloadDocumentPdf,
} from '../services/clinicalDocumentsService'
import { getTemplates } from '../services/templateService'
import { extractApiError } from '../utils/errorMessages'

const DOC_TYPE_META = {
  prescription: {
    label: 'Receta / Récipe',
    description: 'Indicación de fármacos, dosis y pauta de administración.',
    titlePlaceholder: 'Ej. Récipe post-extracción / Antibióticos',
    contentPlaceholder:
      'Ej. 1) Amoxicilina 500 mg: tomar 1 cápsula cada 8 horas durante 7 días.\n2) Ibuprofeno 400 mg: tomar 1 tableta cada 8 horas si presenta dolor o inflamación.',
  },
  consent: {
    label: 'Consentimiento informado',
    description: 'Autorización formal del paciente antes del procedimiento.',
    titlePlaceholder: 'Ej. Consentimiento informado para exodoncia simple',
    contentPlaceholder:
      'Yo, en pleno uso de mis facultades, declaro haber sido informado(a) de manera clara sobre el procedimiento odontológico propuesto, sus beneficios, riesgos posibles y cuidados posteriores, autorizando su realización.',
  },
}

export function ClinicalDocumentFormModal({
  isOpen,
  onClose,
  onSaved,
  patientId,
  patientName,
  patientDocumentId,
  initialDocType = 'prescription',
}) {
  const [docType, setDocType] = useState(initialDocType)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [templates, setTemplates] = useState([])
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [submittingMode, setSubmittingMode] = useState(null) // 'save' | 'pdf' | null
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
        if (isMounted) {
          setTemplates([])
        }
      })

    return () => {
      isMounted = false
    }
  }, [isOpen])

  const templateOptions = useMemo(() => {
    return templates.map((tpl) => ({
      value: String(tpl.id),
      label: tpl.category ? `${tpl.title} (${tpl.category})` : tpl.title,
    }))
  }, [templates])

  if (!isOpen) {
    return null
  }

  const activeMeta = DOC_TYPE_META[docType] || DOC_TYPE_META.prescription
  const isSubmitting = submittingMode !== null

  const handleApplyTemplate = (templateId) => {
    setSelectedTemplateId(templateId)
    const chosen = templates.find((t) => String(t.id) === String(templateId))
    if (!chosen) return

    setTitle((prev) => (prev.trim() ? prev : chosen.title))
    setContent((prev) =>
      prev.trim() ? `${prev.trim()}\n\n${chosen.content}` : chosen.content,
    )
  }

  const handleSaveDocument = async (shouldDownloadPdf) => {
    setErrorMessage('')

    const cleanTitle = title.trim()
    const cleanContent = content.trim()

    if (cleanTitle.length < 2) {
      setErrorMessage('Ingresa un título de al menos 2 caracteres.')
      return
    }
    if (cleanContent.length < 3) {
      setErrorMessage('Ingresa el contenido del documento clínico.')
      return
    }

    setSubmittingMode(shouldDownloadPdf ? 'pdf' : 'save')

    let createdDoc = null
    try {
      createdDoc = await createPatientDocument(patientId, {
        doc_type: docType,
        title: cleanTitle,
        content: cleanContent,
      })
    } catch (error) {
      setErrorMessage(
        extractApiError(error, 'No se pudo guardar el documento clínico.'),
      )
      setSubmittingMode(null)
      return
    }

    onSaved?.(createdDoc)

    if (shouldDownloadPdf) {
      try {
        const prefix = docType === 'prescription' ? 'receta' : 'consentimiento'
        await downloadDocumentPdf(
          patientId,
          createdDoc.id,
          `${prefix}_${patientDocumentId || patientId}_${createdDoc.id}.pdf`,
        )
      } catch (error) {
        setErrorMessage(
          extractApiError(
            error,
            'El documento se guardó, pero no se pudo descargar el PDF en este momento.',
          ),
        )
        setSubmittingMode(null)
        return
      }
    }

    setSubmittingMode(null)
    onClose()
  }

  const handleFormSubmit = (event) => {
    event.preventDefault()
    handleSaveDocument(false)
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clinical-doc-modal-title"
    >
      <div className="modal-card modal-card-lg">
        <div className="modal-header">
          <div>
            <h2 id="clinical-doc-modal-title">Nuevo documento clínico</h2>
            {patientName && (
              <span className="field-hint">Paciente: {patientName}</span>
            )}
          </div>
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

        <form className="auth-form" onSubmit={handleFormSubmit}>
          <div className="form-group">
            <span className="doc-selector-label">Tipo de documento *</span>
            <div className="doc-type-grid" role="group" aria-label="Tipo de documento">
              <button
                type="button"
                className={`doc-type-card ${
                  docType === 'prescription' ? 'is-selected' : ''
                }`}
                onClick={() => setDocType('prescription')}
                disabled={isSubmitting}
                aria-pressed={docType === 'prescription'}
              >
                <div className="doc-type-card-head">
                  <FileText size={17} aria-hidden="true" />
                  <strong>{DOC_TYPE_META.prescription.label}</strong>
                </div>
                <span>{DOC_TYPE_META.prescription.description}</span>
              </button>

              <button
                type="button"
                className={`doc-type-card ${
                  docType === 'consent' ? 'is-selected' : ''
                }`}
                onClick={() => setDocType('consent')}
                disabled={isSubmitting}
                aria-pressed={docType === 'consent'}
              >
                <div className="doc-type-card-head">
                  <ClipboardCheck size={17} aria-hidden="true" />
                  <strong>{DOC_TYPE_META.consent.label}</strong>
                </div>
                <span>{DOC_TYPE_META.consent.description}</span>
              </button>
            </div>
          </div>

          {templateOptions.length > 0 && (
            <div className="template-picker-bar">
              <div className="template-picker-title">
                <Sparkles size={15} aria-hidden="true" />
                <span>Cargar desde plantilla rápida</span>
              </div>
              <div className="template-picker-controls">
                <CustomSelect
                  id="doc-template-picker"
                  value={selectedTemplateId}
                  onChange={handleApplyTemplate}
                  disabled={isSubmitting}
                  placeholder="Selecciona una plantilla para precargar..."
                  ariaLabel="Cargar desde plantilla rápida"
                  options={templateOptions}
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="doc-title">Título *</label>
            <input
              id="doc-title"
              name="title"
              type="text"
              className="field-input"
              placeholder={activeMeta.titlePlaceholder}
              minLength={2}
              maxLength={180}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="doc-content">Contenido *</label>
            <textarea
              id="doc-content"
              name="content"
              rows={7}
              className="field-input field-textarea field-textarea-lg"
              placeholder={activeMeta.contentPlaceholder}
              value={content}
              onChange={(event) => setContent(event.target.value)}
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
              className="btn-outline"
              disabled={isSubmitting}
            >
              <Save size={15} aria-hidden="true" />
              <span>
                {submittingMode === 'save' ? 'Guardando...' : 'Guardar'}
              </span>
            </button>

            <button
              type="button"
              className="btn-primary"
              onClick={() => handleSaveDocument(true)}
              disabled={isSubmitting}
            >
              <FileDown size={15} aria-hidden="true" />
              <span>
                {submittingMode === 'pdf'
                  ? 'Generando PDF...'
                  : 'Guardar y descargar PDF'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
