import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Download,
  Edit3,
  FileCheck2,
  FileDown,
  FilePlus2,
  FileText,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Save,
  Trash2,
  User,
} from 'lucide-react'
import { AppointmentFormModal } from '../components/AppointmentFormModal'
import { ClinicalRecordFormModal } from '../components/ClinicalRecordFormModal'
import { CustomSelect } from '../components/CustomSelect'
import { PatientFormModal } from '../components/PatientFormModal'
import {
  deleteAppointment,
  downloadAppointmentIcs,
  getAppointmentGoogleCalendarLink,
  getAppointmentWhatsAppReminder,
  getPatientAppointments,
  sendAppointmentReminderEmail,
  updateAppointmentStatus,
} from '../services/appointmentService'
import {
  deleteClinicalRecord,
  downloadIndicationsPdf,
  getPatientClinicalRecords,
  getWhatsAppLink,
} from '../services/clinicalRecordService'
import { getPatientById, upsertAnamnesis } from '../services/patientService'
import {
  APPOINTMENT_STATUS_META,
  APPOINTMENT_STATUS_OPTIONS,
  formatShortDate,
  formatTimeRange,
  parseLocalDateTime,
} from '../utils/appointmentUtils'
import { extractApiError } from '../utils/errorMessages'
import { calculateAge } from '../utils/dateUtils'
import '../styles/appointments.css'
import '../styles/integrations.css'

function formatDateTime(isoString) {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function buildAnamnesisForm(anamnesis) {
  return {
    allergies: anamnesis?.allergies || '',
    chronic_conditions: anamnesis?.chronic_conditions || '',
    current_medications: anamnesis?.current_medications || '',
    takes_anticoagulants: Boolean(anamnesis?.takes_anticoagulants),
    is_pregnant: Boolean(anamnesis?.is_pregnant),
    medical_notes: anamnesis?.medical_notes || '',
  }
}

export function PatientDetailPage() {
  const { id } = useParams()

  const [patient, setPatient] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [activeTab, setActiveTab] = useState('anamnesis')
  const [editModalOpen, setEditModalOpen] = useState(false)

  // Estado de Anamnesis
  const [anamnesisForm, setAnamnesisForm] = useState(() =>
    buildAnamnesisForm(null),
  )
  const [savingAnamnesis, setSavingAnamnesis] = useState(false)
  const [anamnesisFeedback, setAnamnesisFeedback] = useState('')
  const [anamnesisError, setAnamnesisError] = useState('')

  // Estado de Evoluciones Clínicas (carga derivada de queryKey)
  const [records, setRecords] = useState([])
  const [recordsRefreshTick, setRecordsRefreshTick] = useState(0)
  const [loadedRecordsKey, setLoadedRecordsKey] = useState('')
  const [recordsError, setRecordsError] = useState('')
  const [recordModalOpen, setRecordModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState(null)
  const [recordFromAppointment, setRecordFromAppointment] = useState(null)
  const [downloadingPdfId, setDownloadingPdfId] = useState(null)
  const [loadingWaId, setLoadingWaId] = useState(null)
  const [deletingRecordId, setDeletingRecordId] = useState(null)

  // Estado de Citas del Paciente (carga derivada de queryKey)
  const [patientAppointments, setPatientAppointments] = useState([])
  const [appointmentsRefreshTick, setAppointmentsRefreshTick] = useState(0)
  const [loadedAppointmentsKey, setLoadedAppointmentsKey] = useState('')
  const [appointmentsError, setAppointmentsError] = useState('')
  const [appointmentsFeedback, setAppointmentsFeedback] = useState('')
  const [appointmentModalOpen, setAppointmentModalOpen] = useState(false)
  const [editingAppointment, setEditingAppointment] = useState(null)
  const [updatingApptStatusId, setUpdatingApptStatusId] = useState(null)
  const [loadingApptWaId, setLoadingApptWaId] = useState(null)
  const [sendingApptEmailId, setSendingApptEmailId] = useState(null)
  const [loadingApptGcalId, setLoadingApptGcalId] = useState(null)
  const [downloadingApptIcsId, setDownloadingApptIcsId] = useState(null)
  const [deletingApptId, setDeletingApptId] = useState(null)

  const recordsQueryKey = `${id}|${recordsRefreshTick}`
  const recordsLoading = loadedRecordsKey !== recordsQueryKey

  const appointmentsQueryKey = `${id}|${appointmentsRefreshTick}`
  const appointmentsLoading = loadedAppointmentsKey !== appointmentsQueryKey

  useEffect(() => {
    let isMounted = true

    getPatientById(id)
      .then((data) => {
        if (isMounted) {
          setPatient(data)
          setAnamnesisForm(buildAnamnesisForm(data.anamnesis))
          setErrorMessage('')
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(
            extractApiError(error, 'No se pudo cargar la ficha del paciente.'),
          )
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [id])

  useEffect(() => {
    let isMounted = true

    getPatientClinicalRecords(id)
      .then((list) => {
        if (isMounted) {
          setRecords(Array.isArray(list) ? list : [])
          setRecordsError('')
        }
      })
      .catch((error) => {
        if (isMounted) {
          setRecordsError(
            extractApiError(
              error,
              'No se pudieron cargar las evoluciones clínicas.',
            ),
          )
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoadedRecordsKey(recordsQueryKey)
        }
      })

    return () => {
      isMounted = false
    }
  }, [id, recordsQueryKey])

  useEffect(() => {
    let isMounted = true

    getPatientAppointments(id)
      .then((list) => {
        if (isMounted) {
          setPatientAppointments(Array.isArray(list) ? list : [])
          setAppointmentsError('')
        }
      })
      .catch((error) => {
        if (isMounted) {
          setAppointmentsError(
            extractApiError(error, 'No se pudieron cargar las citas del paciente.'),
          )
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoadedAppointmentsKey(appointmentsQueryKey)
        }
      })

    return () => {
      isMounted = false
    }
  }, [id, appointmentsQueryKey])

  const triggerRecordsReload = () => {
    setRecordsRefreshTick((prev) => prev + 1)
  }

  const triggerAppointmentsReload = () => {
    setAppointmentsRefreshTick((prev) => prev + 1)
  }

  const handleAnamnesisChange = (event) => {
    const { name, value, type, checked } = event.target
    setAnamnesisFeedback('')
    setAnamnesisError('')
    setAnamnesisForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleSaveAnamnesis = async (event) => {
    event.preventDefault()
    setSavingAnamnesis(true)
    setAnamnesisFeedback('')
    setAnamnesisError('')

    try {
      const payload = {
        allergies: anamnesisForm.allergies.trim() || null,
        chronic_conditions: anamnesisForm.chronic_conditions.trim() || null,
        current_medications: anamnesisForm.current_medications.trim() || null,
        takes_anticoagulants: anamnesisForm.takes_anticoagulants,
        is_pregnant: anamnesisForm.is_pregnant,
        medical_notes: anamnesisForm.medical_notes.trim() || null,
      }

      const updatedAnamnesis = await upsertAnamnesis(patient.id, payload)
      setPatient((prev) => ({ ...prev, anamnesis: updatedAnamnesis }))
      setAnamnesisForm(buildAnamnesisForm(updatedAnamnesis))
      setAnamnesisFeedback('Anamnesis médica actualizada correctamente.')
    } catch (error) {
      setAnamnesisError(
        extractApiError(error, 'No se pudo guardar la anamnesis del paciente.'),
      )
    } finally {
      setSavingAnamnesis(false)
    }
  }

  const handleDownloadPdf = async (record) => {
    setDownloadingPdfId(record.id)
    setRecordsError('')

    try {
      const filename = `indicaciones_${patient.document_id}_${record.id}.pdf`
      await downloadIndicationsPdf(record.id, filename)
    } catch (error) {
      setRecordsError(
        extractApiError(
          error,
          'No se pudo descargar el PDF de indicaciones.',
        ),
      )
    } finally {
      setDownloadingPdfId(null)
    }
  }

  const handleOpenWhatsApp = async (record) => {
    setLoadingWaId(record.id)
    setRecordsError('')

    try {
      const data = await getWhatsAppLink(record.id)
      window.open(data.whatsapp_url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      setRecordsError(
        extractApiError(
          error,
          'No se pudo generar el enlace de WhatsApp.',
        ),
      )
    } finally {
      setLoadingWaId(null)
    }
  }

  const handleDeleteRecord = async (record) => {
    const confirmed = window.confirm(
      `¿Eliminar la evolución "${record.procedure_performed}"? Esta acción no se puede deshacer.`,
    )
    if (!confirmed) return

    setDeletingRecordId(record.id)
    setRecordsError('')

    try {
      await deleteClinicalRecord(record.id)
      triggerRecordsReload()
      triggerAppointmentsReload()
    } catch (error) {
      setRecordsError(
        extractApiError(error, 'No se pudo eliminar la evolución clínica.'),
      )
    } finally {
      setDeletingRecordId(null)
    }
  }

  const handleAppointmentStatusChange = async (appointmentId, nextStatus) => {
    setUpdatingApptStatusId(appointmentId)
    setAppointmentsError('')

    try {
      await updateAppointmentStatus(appointmentId, nextStatus)
      triggerAppointmentsReload()
    } catch (error) {
      setAppointmentsError(
        extractApiError(error, 'No se pudo cambiar el estado de la cita.'),
      )
    } finally {
      setUpdatingApptStatusId(null)
    }
  }

  const handleAppointmentWhatsApp = async (appointment) => {
    setLoadingApptWaId(appointment.id)
    setAppointmentsError('')
    setAppointmentsFeedback('')

    try {
      const data = await getAppointmentWhatsAppReminder(appointment.id)
      window.open(data.whatsapp_url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      setAppointmentsError(
        extractApiError(
          error,
          'No se pudo generar el recordatorio por WhatsApp.',
        ),
      )
    } finally {
      setLoadingApptWaId(null)
    }
  }

  const handleSendAppointmentEmail = async (appointment) => {
    setSendingApptEmailId(appointment.id)
    setAppointmentsError('')
    setAppointmentsFeedback('')

    try {
      const res = await sendAppointmentReminderEmail(appointment.id)
      setAppointmentsFeedback(
        `Recordatorio enviado correctamente a ${res.email}.`,
      )
      triggerAppointmentsReload()
    } catch (error) {
      setAppointmentsError(
        extractApiError(
          error,
          'No se pudo enviar el recordatorio por correo.',
        ),
      )
    } finally {
      setSendingApptEmailId(null)
    }
  }

  const handleOpenAppointmentGcal = async (appointment) => {
    setLoadingApptGcalId(appointment.id)
    setAppointmentsError('')

    try {
      const res = await getAppointmentGoogleCalendarLink(appointment.id)
      window.open(res.google_calendar_url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      setAppointmentsError(
        extractApiError(
          error,
          'No se pudo generar el enlace de Google Calendar.',
        ),
      )
    } finally {
      setLoadingApptGcalId(null)
    }
  }

  const handleDownloadAppointmentIcs = async (appointment) => {
    setDownloadingApptIcsId(appointment.id)
    setAppointmentsError('')

    try {
      await downloadAppointmentIcs(
        appointment.id,
        `cita_${appointment.id}.ics`,
      )
    } catch (error) {
      setAppointmentsError(
        extractApiError(error, 'No se pudo descargar el archivo .ics.'),
      )
    } finally {
      setDownloadingApptIcsId(null)
    }
  }

  const handleDeleteAppointment = async (appointment) => {
    const confirmed = window.confirm(
      `¿Eliminar la cita del ${formatShortDate(appointment.start_time)} (${formatTimeRange(appointment.start_time, appointment.end_time)})? Las evoluciones asociadas se conservarán.`,
    )
    if (!confirmed) return

    setDeletingApptId(appointment.id)
    setAppointmentsError('')

    try {
      await deleteAppointment(appointment.id)
      triggerAppointmentsReload()
      triggerRecordsReload()
    } catch (error) {
      setAppointmentsError(
        extractApiError(error, 'No se pudo eliminar la cita.'),
      )
    } finally {
      setDeletingApptId(null)
    }
  }

  if (loading) {
    return (
      <div className="card-surface empty-state" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p>Cargando ficha clínica...</p>
      </div>
    )
  }

  if (errorMessage || !patient) {
    return (
      <div className="card-surface empty-state">
        <AlertCircle size={32} aria-hidden="true" />
        <h3>No se pudo abrir la ficha</h3>
        <p>{errorMessage || 'Paciente no encontrado.'}</p>
        <Link to="/patients" className="btn-outline">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Volver al directorio</span>
        </Link>
      </div>
    )
  }

  const age = calculateAge(patient.birth_date)
  const anamnesis = patient.anamnesis
  const hasAlerts = Boolean(anamnesis?.has_medical_alerts)
  const lastUpdatedText = formatDateTime(anamnesis?.updated_at)

  return (
    <>
      <div>
        <Link to="/patients" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Volver a Pacientes</span>
        </Link>
      </div>

      {hasAlerts && (
        <aside className="medical-alert-banner" role="alert">
          <AlertTriangle size={22} aria-hidden="true" />
          <div>
            <h3>Alertas Médicas Relevantes</h3>
            <ul className="medical-alert-list">
              {anamnesis?.allergies?.trim() && (
                <li>
                  <strong>Alergias:</strong> {anamnesis.allergies}
                </li>
              )}
              {anamnesis?.chronic_conditions?.trim() && (
                <li>
                  <strong>Condiciones crónicas:</strong>{' '}
                  {anamnesis.chronic_conditions}
                </li>
              )}
              {anamnesis?.takes_anticoagulants && (
                <li>
                  <strong>Anticoagulantes:</strong> Paciente bajo tratamiento
                  anticoagulante.
                </li>
              )}
              {anamnesis?.is_pregnant && (
                <li>
                  <strong>Embarazo:</strong> Paciente embarazada (evaluar
                  anestesia, fármacos y radiografías).
                </li>
              )}
            </ul>
          </div>
        </aside>
      )}

      <section className="card-surface patient-hero-card">
        <div>
          <div className="row-actions">
            <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
              {patient.first_name} {patient.last_name}
            </h1>
            {age !== null && (
              <span className="badge badge-neutral">{age} años</span>
            )}
            <span
              className={`badge ${
                patient.is_active ? 'badge-success' : 'badge-neutral'
              }`}
            >
              {patient.is_active ? 'Activo' : 'Inactivo'}
            </span>
          </div>

          <div className="patient-meta-grid">
            <span className="patient-meta-item">
              <User size={15} aria-hidden="true" />
              <span>Cédula: {patient.document_id}</span>
            </span>
            {age !== null && (
              <span className="patient-meta-item">
                <Calendar size={15} aria-hidden="true" />
                <span>{age} años</span>
              </span>
            )}
            <span className="patient-meta-item">
              <Phone size={15} aria-hidden="true" />
              <span>{patient.phone}</span>
            </span>
            {patient.email && (
              <span className="patient-meta-item">
                <Mail size={15} aria-hidden="true" />
                <span>{patient.email}</span>
              </span>
            )}
            {patient.address && (
              <span className="patient-meta-item">
                <MapPin size={15} aria-hidden="true" />
                <span>{patient.address}</span>
              </span>
            )}
          </div>

          {patient.consultation_reason?.trim() && (
            <div className="patient-consultation-reason">
              <FileText size={15} aria-hidden="true" />
              <div className="patient-consultation-text">
                <span className="patient-consultation-label">
                  Motivo de consulta:
                </span>{' '}
                <span>{patient.consultation_reason}</span>
              </div>
            </div>
          )}
        </div>

        <div className="hero-actions">
          <a
            href={`https://wa.me/${patient.phone}`}
            target="_blank"
            rel="noopener noreferrer"
            className="wa-btn"
          >
            <MessageCircle size={15} aria-hidden="true" />
            <span>Contactar WhatsApp</span>
          </a>

          <button
            type="button"
            className="btn-outline"
            onClick={() => setEditModalOpen(true)}
          >
            <Edit3 size={15} aria-hidden="true" />
            <span>Editar datos</span>
          </button>
        </div>
      </section>

      <section className="card-surface">
        <div className="tabs-bar" role="tablist" aria-label="Secciones de la ficha">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'anamnesis'}
            className={`tab-btn ${activeTab === 'anamnesis' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('anamnesis')}
          >
            Anamnesis
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'records'}
            className={`tab-btn ${activeTab === 'records' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('records')}
          >
            Evoluciones e Indicaciones ({records.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'appointments'}
            className={`tab-btn ${
              activeTab === 'appointments' ? 'is-active' : ''
            }`}
            onClick={() => setActiveTab('appointments')}
          >
            Citas ({patientAppointments.length})
          </button>
        </div>

        <div className="tab-panel" role="tabpanel">
          {activeTab === 'anamnesis' && (
            <form className="anamnesis-form" onSubmit={handleSaveAnamnesis}>
              {anamnesisError && (
                <div className="alert alert-error" role="alert">
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>{anamnesisError}</span>
                </div>
              )}

              {anamnesisFeedback && (
                <div className="alert alert-success" role="status">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>{anamnesisFeedback}</span>
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="anamnesis-allergies">
                    Alergias a medicamentos o materiales
                  </label>
                  <textarea
                    id="anamnesis-allergies"
                    name="allergies"
                    className="field-textarea"
                    placeholder="Penicilina, AINEs, látex, anestésicos..."
                    value={anamnesisForm.allergies}
                    onChange={handleAnamnesisChange}
                    disabled={savingAnamnesis}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="anamnesis-chronic">
                    Enfermedades sistémicas / crónicas
                  </label>
                  <textarea
                    id="anamnesis-chronic"
                    name="chronic_conditions"
                    className="field-textarea"
                    placeholder="Hipertensión arterial, diabetes, cardiopatías..."
                    value={anamnesisForm.chronic_conditions}
                    onChange={handleAnamnesisChange}
                    disabled={savingAnamnesis}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="anamnesis-medications">
                  Medicación actual
                </label>
                <textarea
                  id="anamnesis-medications"
                  name="current_medications"
                  className="field-textarea"
                  placeholder="Fármacos, dosis y frecuencia..."
                  value={anamnesisForm.current_medications}
                  onChange={handleAnamnesisChange}
                  disabled={savingAnamnesis}
                />
              </div>

              <div className="anamnesis-switches">
                <label className="checkbox-toggle">
                  <input
                    type="checkbox"
                    name="takes_anticoagulants"
                    checked={anamnesisForm.takes_anticoagulants}
                    onChange={handleAnamnesisChange}
                    disabled={savingAnamnesis}
                  />
                  <span>Toma anticoagulantes</span>
                </label>

                <label className="checkbox-toggle">
                  <input
                    type="checkbox"
                    name="is_pregnant"
                    checked={anamnesisForm.is_pregnant}
                    onChange={handleAnamnesisChange}
                    disabled={savingAnamnesis}
                  />
                  <span>Embarazo</span>
                </label>
              </div>

              <div className="form-group">
                <label htmlFor="anamnesis-notes">
                  Notas médicas adicionales
                </label>
                <textarea
                  id="anamnesis-notes"
                  name="medical_notes"
                  className="field-textarea"
                  placeholder="Cirugías previas, hábitos, observaciones clínicas..."
                  value={anamnesisForm.medical_notes}
                  onChange={handleAnamnesisChange}
                  disabled={savingAnamnesis}
                />
              </div>

              <div className="anamnesis-footer">
                <span className="updated-timestamp">
                  {lastUpdatedText
                    ? `Última actualización: ${lastUpdatedText}`
                    : 'Sin actualizaciones registradas aún.'}
                </span>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={savingAnamnesis}
                >
                  <Save size={16} aria-hidden="true" />
                  <span>
                    {savingAnamnesis ? 'Guardando...' : 'Guardar Anamnesis'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {activeTab === 'records' && (
            <div className="records-tab-content">
              <div className="records-header">
                <div>
                  <h3>Historial de Evoluciones e Indicaciones</h3>
                  <p className="page-subtitle">
                    Registra cada atención, genera la hoja PDF para el paciente
                    o envíala directo por WhatsApp.
                  </p>
                </div>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setEditingRecord(null)
                    setRecordFromAppointment(null)
                    setRecordModalOpen(true)
                  }}
                >
                  <Plus size={17} aria-hidden="true" />
                  <span>Nueva Evolución</span>
                </button>
              </div>

              {recordsError && (
                <div className="alert alert-error" role="alert">
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>{recordsError}</span>
                </div>
              )}

              {recordsLoading ? (
                <div className="empty-state" role="status" aria-live="polite">
                  <div className="spinner" aria-hidden="true" />
                  <p>Cargando evoluciones clínicas...</p>
                </div>
              ) : records.length === 0 ? (
                <div className="empty-state">
                  <FileText size={32} aria-hidden="true" />
                  <h3>Sin evoluciones registradas</h3>
                  <p>
                    Registra la primera evolución clínica para documentar el
                    procedimiento, su diagnóstico e indicaciones descargables en
                    PDF.
                  </p>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      setEditingRecord(null)
                      setRecordModalOpen(true)
                    }}
                  >
                    <Plus size={16} aria-hidden="true" />
                    <span>Registrar primera evolución</span>
                  </button>
                </div>
              ) : (
                <div className="timeline-list">
                  {records.map((record) => (
                    <article key={record.id} className="timeline-card">
                      <div className="timeline-card-header">
                        <div>
                          <div className="timeline-title-row">
                            <h4>{record.procedure_performed}</h4>
                            {record.tooth_number && (
                              <span className="module-badge module-badge-active">
                                Pieza {record.tooth_number}
                              </span>
                            )}
                          </div>
                          <span className="timeline-meta">
                            {formatDateTime(record.visit_date)}
                            {record.doctor_name
                              ? ` · Dr(a). ${record.doctor_name}`
                              : ''}
                          </span>
                        </div>
                      </div>

                      {record.patient_diagnosis && (
                        <div className="patient-summary-box">
                          <div className="patient-summary-section">
                            <strong>Diagnóstico</strong>
                            <p>{record.patient_diagnosis}</p>
                          </div>
                        </div>
                      )}

                      {record.technical_notes && (
                        <div className="internal-note-box">
                          <div className="internal-note-label">
                            <Lock size={13} aria-hidden="true" />
                            <span>Nota técnica (uso interno · privada)</span>
                          </div>
                          <p>{record.technical_notes}</p>
                        </div>
                      )}

                      {record.care_instructions && (
                        <div className="patient-summary-box">
                          <div className="patient-summary-section">
                            <strong>Indicaciones para el paciente</strong>
                            <p>{record.care_instructions}</p>
                          </div>
                        </div>
                      )}

                      <div className="timeline-actions">
                        <button
                          type="button"
                          className="btn-icon-sm btn-accent-soft"
                          onClick={() => handleDownloadPdf(record)}
                          disabled={downloadingPdfId === record.id}
                        >
                          <FileDown size={14} aria-hidden="true" />
                          <span>
                            {downloadingPdfId === record.id
                              ? 'Generando PDF...'
                              : 'PDF'}
                          </span>
                        </button>

                        <button
                          type="button"
                          className="wa-btn wa-btn-action"
                          onClick={() => handleOpenWhatsApp(record)}
                          disabled={loadingWaId === record.id}
                        >
                          <MessageCircle size={14} aria-hidden="true" />
                          <span>
                            {loadingWaId === record.id
                              ? 'Abriendo...'
                              : 'WhatsApp'}
                          </span>
                        </button>

                        <button
                          type="button"
                          className="btn-icon-sm"
                          onClick={() => {
                            setEditingRecord(record)
                            setRecordModalOpen(true)
                          }}
                        >
                          <Edit3 size={14} aria-hidden="true" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          className="btn-icon-sm btn-icon-danger"
                          onClick={() => handleDeleteRecord(record)}
                          disabled={deletingRecordId === record.id}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          <span>
                            {deletingRecordId === record.id
                              ? 'Eliminando...'
                              : 'Eliminar'}
                          </span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'appointments' && (
            <div className="records-tab-content">
              <div className="records-header">
                <div>
                  <h3>Citas del Paciente</h3>
                  <p className="page-subtitle">
                    Agenda turnos futuros, envía recordatorios por WhatsApp o
                    registra la evolución clínica desde una cita.
                  </p>
                </div>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setEditingAppointment(null)
                    setAppointmentModalOpen(true)
                  }}
                >
                  <Plus size={17} aria-hidden="true" />
                  <span>Agendar Cita</span>
                </button>
              </div>

              {appointmentsError && (
                <div className="alert alert-error" role="alert">
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>{appointmentsError}</span>
                </div>
              )}

              {appointmentsFeedback && (
                <div className="alert alert-success" role="status">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>{appointmentsFeedback}</span>
                </div>
              )}

              {appointmentsLoading ? (
                <div className="empty-state" role="status" aria-live="polite">
                  <div className="spinner" aria-hidden="true" />
                  <p>Cargando citas del paciente...</p>
                </div>
              ) : patientAppointments.length === 0 ? (
                <div className="empty-state">
                  <Calendar size={32} aria-hidden="true" />
                  <h3>Sin citas registradas</h3>
                  <p>
                    Este paciente aún no tiene citas en agenda. Programa la
                    primera cita desde aquí.
                  </p>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      setEditingAppointment(null)
                      setAppointmentModalOpen(true)
                    }}
                  >
                    <Plus size={16} aria-hidden="true" />
                    <span>Agendar primera cita</span>
                  </button>
                </div>
              ) : (
                (() => {
                  const now = new Date()
                  const upcoming = patientAppointments
                    .filter(
                      (appt) =>
                        parseLocalDateTime(appt.end_time) >= now &&
                        appt.status !== 'cancelled' &&
                        appt.status !== 'no_show',
                    )
                    .sort(
                      (a, b) =>
                        parseLocalDateTime(a.start_time) -
                        parseLocalDateTime(b.start_time),
                    )

                  const upcomingIds = new Set(upcoming.map((item) => item.id))
                  const past = patientAppointments.filter(
                    (appt) => !upcomingIds.has(appt.id),
                  )

                  const renderAppointmentCard = (appt) => {
                    const statusMeta =
                      APPOINTMENT_STATUS_META[appt.status] ||
                      APPOINTMENT_STATUS_META.scheduled

                    return (
                      <article
                        key={appt.id}
                        className={`card-surface day-appointment-row ${statusMeta.borderClass}`}
                      >
                        <div className="day-time-column">
                          <span className="day-time-start">
                            {formatShortDate(appt.start_time)}
                          </span>
                          <span className="day-time-end">
                            {formatTimeRange(appt.start_time, appt.end_time)}
                          </span>
                        </div>

                        <div className="day-appointment-body">
                          <div className="day-appointment-top">
                            <div>
                              <h4 style={{ margin: 0, fontSize: '1rem' }}>
                                {appt.reason}
                              </h4>
                            </div>

                            <div className="day-badges-group">
                              <span
                                className={`appt-badge ${statusMeta.badgeClass}`}
                              >
                                {statusMeta.label}
                              </span>

                              {appt.has_clinical_record && (
                                <span className="badge badge-success">
                                  <FileCheck2 size={13} aria-hidden="true" />
                                  Evolución registrada
                                </span>
                              )}

                              {appt.reminder_sent && (
                                <span className="badge badge-neutral">
                                  <BellRing size={13} aria-hidden="true" />
                                  Recordatorio enviado
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="day-appointment-actions">
                            <CustomSelect
                              className="inline-status-select"
                              value={appt.status}
                              onChange={(nextStatus) =>
                                handleAppointmentStatusChange(appt.id, nextStatus)
                              }
                              disabled={updatingApptStatusId === appt.id}
                              ariaLabel="Cambiar estado de la cita"
                              options={APPOINTMENT_STATUS_OPTIONS}
                            />

                            <button
                              type="button"
                              className="wa-btn wa-btn-action"
                              onClick={() => handleAppointmentWhatsApp(appt)}
                              disabled={loadingApptWaId === appt.id}
                            >
                              <MessageCircle size={14} aria-hidden="true" />
                              <span>
                                {loadingApptWaId === appt.id
                                  ? 'Abriendo...'
                                  : 'WhatsApp'}
                              </span>
                            </button>

                            {!appt.has_clinical_record && (
                              <button
                                type="button"
                                className="btn-icon-sm btn-accent-soft"
                                onClick={() => {
                                  setEditingRecord(null)
                                  setRecordFromAppointment(appt)
                                  setRecordModalOpen(true)
                                }}
                              >
                                <FilePlus2 size={14} aria-hidden="true" />
                                <span>Registrar evolución</span>
                              </button>
                            )}

                            <button
                              type="button"
                              className="btn-icon-sm"
                              onClick={() => {
                                setEditingAppointment(appt)
                                setAppointmentModalOpen(true)
                              }}
                            >
                              <Edit3 size={14} aria-hidden="true" />
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              className="btn-icon-sm btn-icon-danger"
                              onClick={() => handleDeleteAppointment(appt)}
                              disabled={deletingApptId === appt.id}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                              <span>
                                {deletingApptId === appt.id
                                  ? 'Eliminando...'
                                  : 'Eliminar'}
                              </span>
                            </button>
                          </div>

                          <div className="appt-sync-actions-row">
                            <button
                              type="button"
                              className="btn-icon-sm"
                              onClick={() => handleSendAppointmentEmail(appt)}
                              disabled={
                                !(appt.patient?.email || patient.email) ||
                                sendingApptEmailId === appt.id
                              }
                              title={
                                !(appt.patient?.email || patient.email)
                                  ? 'El paciente no tiene correo registrado'
                                  : appt.reminder_sent
                                    ? 'Ya se envió un recordatorio; clic para reenviar'
                                    : 'Enviar recordatorio con invitación .ics por correo'
                              }
                            >
                              <Mail size={14} aria-hidden="true" />
                              <span>
                                {sendingApptEmailId === appt.id
                                  ? 'Enviando...'
                                  : appt.reminder_sent
                                    ? 'Reenviar correo'
                                    : 'Enviar correo'}
                              </span>
                            </button>

                            <button
                              type="button"
                              className="btn-icon-sm"
                              onClick={() => handleOpenAppointmentGcal(appt)}
                              disabled={loadingApptGcalId === appt.id}
                            >
                              <CalendarPlus size={14} aria-hidden="true" />
                              <span>
                                {loadingApptGcalId === appt.id
                                  ? 'Abriendo...'
                                  : 'Google Calendar'}
                              </span>
                            </button>

                            <button
                              type="button"
                              className="btn-icon-sm"
                              onClick={() => handleDownloadAppointmentIcs(appt)}
                              disabled={downloadingApptIcsId === appt.id}
                            >
                              <Download size={14} aria-hidden="true" />
                              <span>
                                {downloadingApptIcsId === appt.id
                                  ? 'Descargando...'
                                  : '.ics'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </article>
                    )
                  }

                  return (
                    <>
                      {upcoming.length > 0 && (
                        <div className="patient-appointments-group">
                          <h4 className="patient-appointments-subtitle">
                            Próximas citas ({upcoming.length})
                          </h4>
                          {upcoming.map(renderAppointmentCard)}
                        </div>
                      )}

                      {past.length > 0 && (
                        <div className="patient-appointments-group">
                          <h4 className="patient-appointments-subtitle">
                            Historial de citas ({past.length})
                          </h4>
                          {past.map(renderAppointmentCard)}
                        </div>
                      )}
                    </>
                  )
                })()
              )}
            </div>
          )}
        </div>
      </section>

      {editModalOpen && (
        <PatientFormModal
          key={`edit-detail-${patient.id}`}
          isOpen={editModalOpen}
          onClose={() => setEditModalOpen(false)}
          onSaved={(updatedPatient) => {
            setPatient(updatedPatient)
          }}
          patient={patient}
        />
      )}

      {recordModalOpen && (
        <ClinicalRecordFormModal
          key={
            editingRecord
              ? `rec-${editingRecord.id}`
              : recordFromAppointment
                ? `rec-appt-${recordFromAppointment.id}`
                : 'rec-new'
          }
          isOpen={recordModalOpen}
          onClose={() => {
            setRecordModalOpen(false)
            setRecordFromAppointment(null)
          }}
          onSaved={() => {
            triggerRecordsReload()
            triggerAppointmentsReload()
          }}
          patientId={patient.id}
          record={editingRecord}
          appointmentId={recordFromAppointment?.id ?? null}
          initialProcedure={recordFromAppointment?.reason || ''}
          initialVisitDate={recordFromAppointment?.start_time || null}
        />
      )}

      {appointmentModalOpen && (
        <AppointmentFormModal
          key={
            editingAppointment
              ? `patient-appt-${editingAppointment.id}`
              : `patient-appt-new-${patient.id}`
          }
          isOpen={appointmentModalOpen}
          onClose={() => setAppointmentModalOpen(false)}
          onSaved={triggerAppointmentsReload}
          appointment={editingAppointment}
          lockedPatient={patient}
        />
      )}
    </>
  )
}
