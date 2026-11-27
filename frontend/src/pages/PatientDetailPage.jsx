import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit3,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  User,
} from 'lucide-react'
import { PatientFormModal } from '../components/PatientFormModal'
import { getPatientById, upsertAnamnesis } from '../services/patientService'
import { extractApiError } from '../utils/errorMessages'

function calculateAge(birthDateStr) {
  if (!birthDateStr) return null
  const parts = birthDateStr.split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null

  const [year, month, day] = parts
  const today = new Date()
  let age = today.getFullYear() - year
  const currentMonth = today.getMonth() + 1
  if (currentMonth < month || (currentMonth === month && today.getDate() < day)) {
    age -= 1
  }
  return age >= 0 ? age : null
}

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

  const [anamnesisForm, setAnamnesisForm] = useState(() =>
    buildAnamnesisForm(null),
  )
  const [savingAnamnesis, setSavingAnamnesis] = useState(false)
  const [anamnesisFeedback, setAnamnesisFeedback] = useState('')
  const [anamnesisError, setAnamnesisError] = useState('')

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
            Evoluciones e Indicaciones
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
            Citas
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
            <div className="empty-state">
              <FileText size={32} aria-hidden="true" />
              <h3>Evoluciones e Indicaciones</h3>
              <p>
                Disponible en la siguiente fase. Aquí registrarás los
                procedimientos realizados por pieza dental (FDI), hojas de
                diagnóstico en PDF y envíos por WhatsApp.
              </p>
            </div>
          )}

          {activeTab === 'appointments' && (
            <div className="empty-state">
              <Calendar size={32} aria-hidden="true" />
              <h3>Historial y Próximas Citas</h3>
              <p>
                Disponible en la siguiente fase. Aquí verás las citas agendadas
                del paciente sincronizadas con Google Calendar y sus
                recordatorios automáticos.
              </p>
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
    </>
  )
}
