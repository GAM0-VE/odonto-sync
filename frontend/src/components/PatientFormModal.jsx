import { useState } from 'react'
import { AlertCircle, ChevronDown, ChevronUp, X } from 'lucide-react'
import { CustomDatePicker } from './CustomDatePicker'
import { CustomSelect } from './CustomSelect'
import { createPatient, updatePatient } from '../services/patientService'
import { calculateAge, getTodayLocalISO } from '../utils/dateUtils'
import { extractApiError } from '../utils/errorMessages'

const EMPTY_ANAMNESIS = {
  allergies: '',
  chronic_conditions: '',
  current_medications: '',
  takes_anticoagulants: false,
  is_pregnant: false,
  medical_notes: '',
}

function sanitizeDocNumber(value, docType) {
  if (docType === 'P') {
    return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15)
  }
  return value.replace(/\D/g, '').slice(0, 9)
}

function parseDocumentId(rawDocumentId) {
  if (!rawDocumentId || typeof rawDocumentId !== 'string') {
    return { docType: 'V', docNumber: '' }
  }

  const normalized = rawDocumentId.trim().toUpperCase()
  const passportMatch = normalized.match(/^P-?([A-Z0-9]+)$/)
  if (passportMatch) {
    return {
      docType: 'P',
      docNumber: sanitizeDocNumber(passportMatch[1], 'P'),
    }
  }

  const cedulaMatch = normalized.match(/^(V|E)-?(\d+)$/)
  if (cedulaMatch) {
    return {
      docType: cedulaMatch[1],
      docNumber: sanitizeDocNumber(cedulaMatch[2], cedulaMatch[1]),
    }
  }

  // Respaldo para registros previos sin prefijo: asume tipo V y extrae dígitos
  return {
    docType: 'V',
    docNumber: sanitizeDocNumber(normalized, 'V'),
  }
}

function getInitialFormState(patient) {
  if (!patient) {
    return {
      docType: 'V',
      docNumber: '',
      first_name: '',
      last_name: '',
      birth_date: '',
      phone: '',
      email: '',
      address: '',
      consultation_reason: '',
    }
  }

  const parsedDoc = parseDocumentId(patient.document_id)

  return {
    docType: parsedDoc.docType,
    docNumber: parsedDoc.docNumber,
    first_name: patient.first_name || '',
    last_name: patient.last_name || '',
    birth_date: patient.birth_date || '',
    phone: (patient.phone || '').replace(/\D/g, '').slice(0, 15),
    email: patient.email || '',
    address: patient.address || '',
    consultation_reason: patient.consultation_reason || '',
  }
}

export function PatientFormModal({ isOpen, onClose, onSaved, patient = null }) {
  const isEditing = Boolean(patient)

  const [formValues, setFormValues] = useState(() =>
    getInitialFormState(patient),
  )
  const [anamnesisValues, setAnamnesisValues] = useState(EMPTY_ANAMNESIS)
  const [showInitialAnamnesis, setShowInitialAnamnesis] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  if (!isOpen) {
    return null
  }

  const isPassport = formValues.docType === 'P'
  const liveAge = calculateAge(formValues.birth_date)

  const handleFieldChange = (event) => {
    const { name, value } = event.target

    if (name === 'docNumber') {
      setFormValues((prev) => ({
        ...prev,
        docNumber: sanitizeDocNumber(value, prev.docType),
      }))
      return
    }

    if (name === 'phone') {
      const onlyDigits = value.replace(/\D/g, '').slice(0, 15)
      setFormValues((prev) => ({ ...prev, phone: onlyDigits }))
      return
    }

    setFormValues((prev) => ({ ...prev, [name]: value }))
  }

  const handleAnamnesisChange = (event) => {
    const { name, value, type, checked } = event.target
    setAnamnesisValues((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    const cleanNumber = sanitizeDocNumber(
      formValues.docNumber,
      formValues.docType,
    )

    if (isPassport && cleanNumber.length < 5) {
      setErrorMessage(
        'El pasaporte debe tener al menos 5 caracteres alfanuméricos.',
      )
      return
    }

    if (!isPassport && cleanNumber.length < 6) {
      setErrorMessage('La cédula debe contener al menos 6 dígitos.')
      return
    }

    setIsSubmitting(true)

    try {
      const basePayload = {
        document_id: `${formValues.docType}-${cleanNumber}`,
        first_name: formValues.first_name.trim(),
        last_name: formValues.last_name.trim(),
        birth_date: formValues.birth_date || null,
        phone: formValues.phone,
        email: formValues.email.trim() || null,
        address: formValues.address.trim() || null,
        consultation_reason: formValues.consultation_reason.trim() || null,
      }

      let savedPatient
      if (isEditing) {
        savedPatient = await updatePatient(patient.id, basePayload)
      } else {
        const hasAnamnesisData =
          anamnesisValues.allergies.trim() ||
          anamnesisValues.chronic_conditions.trim() ||
          anamnesisValues.current_medications.trim() ||
          anamnesisValues.medical_notes.trim() ||
          anamnesisValues.takes_anticoagulants ||
          anamnesisValues.is_pregnant

        if (hasAnamnesisData) {
          basePayload.anamnesis = {
            allergies: anamnesisValues.allergies.trim() || null,
            chronic_conditions:
              anamnesisValues.chronic_conditions.trim() || null,
            current_medications:
              anamnesisValues.current_medications.trim() || null,
            takes_anticoagulants: anamnesisValues.takes_anticoagulants,
            is_pregnant: anamnesisValues.is_pregnant,
            medical_notes: anamnesisValues.medical_notes.trim() || null,
          }
        }

        savedPatient = await createPatient(basePayload)
      }

      onSaved(savedPatient)
      onClose()
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudieron guardar los datos del paciente. Revisa los campos.',
        ),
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
      aria-labelledby="patient-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="patient-modal-title">
            {isEditing ? 'Editar datos del paciente' : 'Registrar nuevo paciente'}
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
              <label htmlFor="patient-doc-number">Cédula / Documento *</label>
              <div className="doc-input-group">
                <CustomSelect
                  id="patient-doc-type"
                  variant="embedded"
                  value={formValues.docType}
                  onChange={(nextType) =>
                    setFormValues((prev) => ({
                      ...prev,
                      docType: nextType,
                      // Al cambiar de P a V/E elimina letras residuales automáticamente
                      docNumber: sanitizeDocNumber(prev.docNumber, nextType),
                    }))
                  }
                  disabled={isSubmitting}
                  ariaLabel="Tipo de documento"
                  options={[
                    { value: 'V', label: 'V' },
                    { value: 'E', label: 'E' },
                    { value: 'P', label: 'P' },
                  ]}
                />
                <input
                  id="patient-doc-number"
                  name="docNumber"
                  type="text"
                  className="doc-number-input"
                  inputMode={isPassport ? 'text' : 'numeric'}
                  maxLength={isPassport ? 15 : 9}
                  placeholder={isPassport ? 'AB123456' : '12345678'}
                  value={formValues.docNumber}
                  onChange={handleFieldChange}
                  required
                  disabled={isSubmitting}
                />
              </div>
              <span className="field-hint">
                {isPassport
                  ? 'Pasaporte: 5 a 15 caracteres alfanuméricos.'
                  : 'Cédula (V/E): 6 a 9 dígitos numéricos.'}
              </span>
            </div>

            <div className="form-group">
              <label htmlFor="patient-birth">Fecha de nacimiento</label>
              <CustomDatePicker
                id="patient-birth"
                name="birth_date"
                value={formValues.birth_date}
                onChange={(nextDate) =>
                  setFormValues((prev) => ({ ...prev, birth_date: nextDate }))
                }
                maxDate={getTodayLocalISO()}
                disabled={isSubmitting}
              />
              {liveAge !== null && (
                <span className="field-hint">
                  Edad calculada: {liveAge} años
                </span>
              )}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="patient-first-name">Nombre *</label>
              <input
                id="patient-first-name"
                name="first_name"
                type="text"
                className="field-input"
                placeholder="María"
                value={formValues.first_name}
                onChange={handleFieldChange}
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="form-group">
              <label htmlFor="patient-last-name">Apellido *</label>
              <input
                id="patient-last-name"
                name="last_name"
                type="text"
                className="field-input"
                placeholder="González"
                value={formValues.last_name}
                onChange={handleFieldChange}
                required
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="patient-phone">Teléfono (WhatsApp) *</label>
              <input
                id="patient-phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                maxLength={15}
                className="field-input"
                placeholder="584141234567"
                value={formValues.phone}
                onChange={handleFieldChange}
                required
                disabled={isSubmitting}
              />
              <span className="field-hint">
                Solo números con código de país para WhatsApp (ej. 584141234567).
              </span>
            </div>

            <div className="form-group">
              <label htmlFor="patient-email">Correo electrónico</label>
              <input
                id="patient-email"
                name="email"
                type="email"
                className="field-input"
                placeholder="paciente@correo.com"
                value={formValues.email}
                onChange={handleFieldChange}
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="patient-address">Dirección</label>
            <input
              id="patient-address"
              name="address"
              type="text"
              className="field-input"
              placeholder="Av. Principal, edificio, ciudad"
              value={formValues.address}
              onChange={handleFieldChange}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="patient-consultation-reason">
              Motivo de consulta
            </label>
            <textarea
              id="patient-consultation-reason"
              name="consultation_reason"
              rows={2}
              className="field-input field-textarea"
              placeholder="Ej. Dolor al frío en molar inferior, revisión general, control de ortodoncia..."
              value={formValues.consultation_reason}
              onChange={handleFieldChange}
              disabled={isSubmitting}
            />
          </div>

          {!isEditing && (
            <div className="collapsible-section">
              <button
                type="button"
                className="collapsible-trigger"
                onClick={() => setShowInitialAnamnesis((prev) => !prev)}
                aria-expanded={showInitialAnamnesis}
              >
                <span>Anamnesis inicial (opcional)</span>
                {showInitialAnamnesis ? (
                  <ChevronUp size={18} />
                ) : (
                  <ChevronDown size={18} />
                )}
              </button>

              {showInitialAnamnesis && (
                <div className="collapsible-body">
                  <div className="form-group">
                    <label htmlFor="init-allergies">Alergias</label>
                    <input
                      id="init-allergies"
                      name="allergies"
                      type="text"
                      className="field-input"
                      placeholder="Ej. Penicilina, látex, lidocaína..."
                      value={anamnesisValues.allergies}
                      onChange={handleAnamnesisChange}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="init-chronic">Enfermedades crónicas</label>
                    <input
                      id="init-chronic"
                      name="chronic_conditions"
                      type="text"
                      className="field-input"
                      placeholder="Ej. Hipertensión, diabetes..."
                      value={anamnesisValues.chronic_conditions}
                      onChange={handleAnamnesisChange}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="init-medications">Medicamentos actuales</label>
                    <input
                      id="init-medications"
                      name="current_medications"
                      type="text"
                      className="field-input"
                      placeholder="Ej. Losartán 50mg..."
                      value={anamnesisValues.current_medications}
                      onChange={handleAnamnesisChange}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="anamnesis-switches">
                    <label className="checkbox-toggle">
                      <input
                        type="checkbox"
                        name="takes_anticoagulants"
                        checked={anamnesisValues.takes_anticoagulants}
                        onChange={handleAnamnesisChange}
                        disabled={isSubmitting}
                      />
                      <span>Toma anticoagulantes</span>
                    </label>

                    <label className="checkbox-toggle">
                      <input
                        type="checkbox"
                        name="is_pregnant"
                        checked={anamnesisValues.is_pregnant}
                        onChange={handleAnamnesisChange}
                        disabled={isSubmitting}
                      />
                      <span>Embarazo</span>
                    </label>
                  </div>

                  <div className="form-group">
                    <label htmlFor="init-notes">Notas médicas adicionales</label>
                    <textarea
                      id="init-notes"
                      name="medical_notes"
                      className="field-textarea"
                      placeholder="Observaciones relevantes antes de la atención..."
                      value={anamnesisValues.medical_notes}
                      onChange={handleAnamnesisChange}
                      disabled={isSubmitting}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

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
                  : 'Crear paciente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
