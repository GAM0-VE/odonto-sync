import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Clock, Search, User, X } from 'lucide-react'
import { CustomDatePicker } from './CustomDatePicker'
import { CustomSelect } from './CustomSelect'
import {
  createAppointment,
  updateAppointment,
} from '../services/appointmentService'
import { getPatients } from '../services/patientService'
import {
  APPOINTMENT_STATUS_OPTIONS,
  addMinutesToTime,
  formatLocalDate,
  formatLocalDateTimePayload,
  formatLocalTime,
  getMinutesBetweenTimes,
} from '../utils/appointmentUtils'
import { extractApiError } from '../utils/errorMessages'

const DURATION_PRESETS = [30, 45, 60, 90]

function getInitialFormState(appointment, lockedPatient, initialDate) {
  if (appointment) {
    return {
      patientId: String(appointment.patient_id),
      date: formatLocalDate(appointment.start_time),
      startTime: formatLocalTime(appointment.start_time),
      endTime: formatLocalTime(appointment.end_time),
      reason: appointment.reason || '',
      status: appointment.status || 'scheduled',
    }
  }

  const defaultDate = initialDate || formatLocalDate(new Date())
  const defaultStart = '09:00'

  return {
    patientId: lockedPatient ? String(lockedPatient.id) : '',
    date: defaultDate,
    startTime: defaultStart,
    endTime: addMinutesToTime(defaultStart, 30),
    reason: '',
    status: 'scheduled',
  }
}

export function AppointmentFormModal({
  isOpen,
  onClose,
  onSaved,
  appointment = null,
  lockedPatient = null,
  initialDate = null,
}) {
  const isEditing = Boolean(appointment)
  const fixedPatient = lockedPatient || (isEditing ? appointment?.patient : null)
  const needsPatientPicker = !fixedPatient

  const [formValues, setFormValues] = useState(() =>
    getInitialFormState(appointment, lockedPatient, initialDate),
  )
  const [patients, setPatients] = useState([])
  const [loadingPatients, setLoadingPatients] = useState(needsPatientPicker)
  const [patientFilter, setPatientFilter] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (!isOpen || !needsPatientPicker) return
    let isMounted = true

    getPatients({ limit: 100 })
      .then((res) => {
        if (isMounted) {
          setPatients(Array.isArray(res?.items) ? res.items : [])
        }
      })
      .catch(() => {
        if (isMounted) {
          setErrorMessage('No se pudo cargar la lista de pacientes activos.')
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoadingPatients(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [isOpen, needsPatientPicker])

  const filteredPatientOptions = useMemo(() => {
    const term = patientFilter.trim().toLowerCase()
    const list = term
      ? patients.filter((p) => {
          const full = `${p.first_name} ${p.last_name} ${p.document_id}`.toLowerCase()
          return full.includes(term)
        })
      : patients

    return list.map((p) => ({
      value: String(p.id),
      label: `${p.first_name} ${p.last_name} — ${p.document_id}`,
    }))
  }, [patients, patientFilter])

  if (!isOpen) {
    return null
  }

  const currentDuration = getMinutesBetweenTimes(
    formValues.startTime,
    formValues.endTime,
  )

  const handleFieldChange = (event) => {
    const { name, value } = event.target

    if (name === 'startTime') {
      setFormValues((prev) => {
        const previousDuration = getMinutesBetweenTimes(
          prev.startTime,
          prev.endTime,
        )
        const durationToKeep =
          previousDuration && previousDuration > 0 ? previousDuration : 30
        return {
          ...prev,
          startTime: value,
          endTime: addMinutesToTime(value, durationToKeep) || prev.endTime,
        }
      })
      return
    }

    setFormValues((prev) => ({ ...prev, [name]: value }))
  }

  const handleApplyDuration = (minutes) => {
    if (!formValues.startTime) return
    setFormValues((prev) => ({
      ...prev,
      endTime: addMinutesToTime(prev.startTime, minutes),
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    if (!formValues.patientId) {
      setErrorMessage('Debes seleccionar un paciente para la cita.')
      return
    }

    if (!formValues.date || !formValues.startTime || !formValues.endTime) {
      setErrorMessage('Completa la fecha, hora de inicio y hora de fin.')
      return
    }

    const diffMinutes = getMinutesBetweenTimes(
      formValues.startTime,
      formValues.endTime,
    )
    if (diffMinutes === null || diffMinutes <= 0) {
      setErrorMessage('La hora de fin debe ser posterior a la hora de inicio.')
      return
    }

    if (formValues.reason.trim().length < 2) {
      setErrorMessage('Ingresa un motivo de consulta válido.')
      return
    }

    setIsSubmitting(true)

    try {
      const startPayload = formatLocalDateTimePayload(
        formValues.date,
        formValues.startTime,
      )
      const endPayload = formatLocalDateTimePayload(
        formValues.date,
        formValues.endTime,
      )

      const saved = isEditing
        ? await updateAppointment(appointment.id, {
            start_time: startPayload,
            end_time: endPayload,
            reason: formValues.reason.trim(),
            status: formValues.status,
          })
        : await createAppointment({
            patient_id: Number(formValues.patientId),
            start_time: startPayload,
            end_time: endPayload,
            reason: formValues.reason.trim(),
            status: formValues.status,
          })

      onSaved(saved)
      onClose()
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudo guardar la cita. Verifica el horario y los datos.',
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
      aria-labelledby="appointment-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="appointment-modal-title">
            {isEditing ? 'Editar / Reprogramar cita' : 'Agendar nueva cita'}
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
          <div className="form-group">
            <label htmlFor="appt-patient">Paciente *</label>
            {fixedPatient ? (
              <div className="locked-patient-box">
                <User size={16} aria-hidden="true" />
                <div>
                  <strong>
                    {fixedPatient.first_name} {fixedPatient.last_name}
                  </strong>
                  <span>{fixedPatient.document_id}</span>
                </div>
              </div>
            ) : loadingPatients ? (
              <span className="field-hint">Cargando pacientes activos...</span>
            ) : (
              <div className="patient-picker-stack">
                {patients.length > 8 && (
                  <div className="input-wrapper">
                    <Search size={16} className="input-icon" aria-hidden="true" />
                    <input
                      type="search"
                      placeholder="Filtrar paciente por nombre o cédula..."
                      value={patientFilter}
                      onChange={(e) => setPatientFilter(e.target.value)}
                      disabled={isSubmitting}
                      aria-label="Filtrar pacientes"
                    />
                  </div>
                )}

                <CustomSelect
                  id="appt-patient"
                  value={formValues.patientId}
                  onChange={(nextPatientId) =>
                    setFormValues((prev) => ({
                      ...prev,
                      patientId: nextPatientId,
                    }))
                  }
                  disabled={isSubmitting || filteredPatientOptions.length === 0}
                  ariaLabel="Seleccionar paciente"
                  placeholder={
                    filteredPatientOptions.length === 0
                      ? 'No hay pacientes disponibles'
                      : 'Selecciona un paciente...'
                  }
                  options={filteredPatientOptions}
                />
              </div>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="appt-date">Fecha *</label>
              <CustomDatePicker
                id="appt-date"
                name="date"
                value={formValues.date}
                onChange={(nextDate) =>
                  setFormValues((prev) => ({ ...prev, date: nextDate }))
                }
                required
                allowClear={false}
                disabled={isSubmitting}
              />
            </div>

            <div className="form-group">
              <label htmlFor="appt-status">Estado</label>
              <CustomSelect
                id="appt-status"
                value={formValues.status}
                onChange={(nextStatus) =>
                  setFormValues((prev) => ({ ...prev, status: nextStatus }))
                }
                disabled={isSubmitting}
                ariaLabel="Estado de la cita"
                options={APPOINTMENT_STATUS_OPTIONS}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="appt-start">Hora de inicio *</label>
              <input
                id="appt-start"
                name="startTime"
                type="time"
                className="field-input"
                value={formValues.startTime}
                onChange={handleFieldChange}
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="form-group">
              <label htmlFor="appt-end">Hora de fin *</label>
              <input
                id="appt-end"
                name="endTime"
                type="time"
                className="field-input"
                value={formValues.endTime}
                onChange={handleFieldChange}
                required
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="form-group">
            <span className="duration-label">
              <Clock size={14} aria-hidden="true" />
              Duración rápida
            </span>
            <div className="duration-pills" role="group" aria-label="Duración rápida">
              {DURATION_PRESETS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  className={`duration-pill ${
                    currentDuration === minutes ? 'is-active' : ''
                  }`}
                  onClick={() => handleApplyDuration(minutes)}
                  disabled={isSubmitting}
                >
                  {minutes} min
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="appt-reason">Motivo de consulta *</label>
            <input
              id="appt-reason"
              name="reason"
              type="text"
              className="field-input"
              placeholder="Ej. Control de ortodoncia, Limpieza dental, Dolor molar..."
              minLength={2}
              maxLength={255}
              value={formValues.reason}
              onChange={handleFieldChange}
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
                  : 'Agendar cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
