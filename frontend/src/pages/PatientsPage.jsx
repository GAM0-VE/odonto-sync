import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  Edit3,
  Eye,
  MessageCircle,
  Plus,
  RotateCcw,
  Search,
  UserX,
  Users,
} from 'lucide-react'
import { PatientFormModal } from '../components/PatientFormModal'
import {
  deactivatePatient,
  getPatients,
  updatePatient,
} from '../services/patientService'
import { extractApiError } from '../utils/errorMessages'
import { calculateAge } from '../utils/dateUtils'

const PAGE_LIMIT = 20

export function PatientsPage() {
  const [patients, setPatients] = useState([])
  const [total, setTotal] = useState(0)
  const [skip, setSkip] = useState(0)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [includeInactive, setIncludeInactive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [togglingId, setTogglingId] = useState(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingPatient, setEditingPatient] = useState(null)

  // Debounce de 300ms para evitar peticiones en cada pulsación de tecla
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim()
      if (trimmed !== debouncedSearch) {
        setLoading(true)
        setDebouncedSearch(trimmed)
        setSkip(0)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchInput, debouncedSearch])

  useEffect(() => {
    let isMounted = true

    getPatients({
      search: debouncedSearch || undefined,
      include_inactive: includeInactive,
      skip,
      limit: PAGE_LIMIT,
    })
      .then((response) => {
        if (isMounted) {
          setPatients(response.items || [])
          setTotal(response.total || 0)
          setErrorMessage('')
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(
            extractApiError(error, 'No se pudo cargar la lista de pacientes.'),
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
  }, [debouncedSearch, includeInactive, skip, refreshTick])

  const triggerReload = () => {
    setLoading(true)
    setRefreshTick((prev) => prev + 1)
  }

  const handleToggleInactiveFilter = (event) => {
    setLoading(true)
    setIncludeInactive(event.target.checked)
    setSkip(0)
  }

  const handleOpenCreate = () => {
    setEditingPatient(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (patient) => {
    setEditingPatient(patient)
    setModalOpen(true)
  }

  const handleToggleStatus = async (patient) => {
    setTogglingId(patient.id)
    setErrorMessage('')

    try {
      if (patient.is_active) {
        await deactivatePatient(patient.id)
      } else {
        await updatePatient(patient.id, { is_active: true })
      }
      triggerReload()
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudo actualizar el estado del paciente.',
        ),
      )
    } finally {
      setTogglingId(null)
    }
  }

  const startItem = total === 0 ? 0 : skip + 1
  const endItem = Math.min(skip + patients.length, total)
  const hasPrev = skip > 0
  const hasNext = skip + PAGE_LIMIT < total

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Pacientes</h1>
          <p className="page-subtitle">
            Directorio clínico, alertas médicas de anamnesis y acceso rápido a
            WhatsApp.
          </p>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={handleOpenCreate}
        >
          <Plus size={18} aria-hidden="true" />
          <span>Nuevo Paciente</span>
        </button>
      </header>

      <section
        className="card-surface toolbar-card"
        aria-label="Filtros de pacientes"
      >
        <div className="search-box">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar por nombre, apellido, cédula o teléfono..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Buscar pacientes"
          />
        </div>

        <label className="checkbox-toggle">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={handleToggleInactiveFilter}
          />
          <span>Mostrar inactivos</span>
        </label>
      </section>

      {errorMessage && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <section className="card-surface">
        {loading ? (
          <div className="empty-state" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <p>Cargando pacientes...</p>
          </div>
        ) : patients.length === 0 ? (
          <div className="empty-state">
            <Users size={34} aria-hidden="true" />
            <h3>No se encontraron pacientes</h3>
            <p>
              {debouncedSearch
                ? 'Intenta con otro término de búsqueda o revisa el filtro de inactivos.'
                : 'Registra tu primer paciente para comenzar su historia clínica y anamnesis.'}
            </p>
            {!debouncedSearch && (
              <button
                type="button"
                className="btn-primary"
                onClick={handleOpenCreate}
              >
                <Plus size={16} aria-hidden="true" />
                <span>Registrar primer paciente</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="patients-table">
                <thead>
                  <tr>
                    <th>Paciente / Cédula</th>
                    <th>Teléfono</th>
                    <th>Correo</th>
                    <th>Alerta Médica</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((patient) => {
                    const age = calculateAge(patient.birth_date)
                    return (
                      <tr key={patient.id}>
                        <td>
                          <div className="patient-name-cell">
                            <span className="patient-full-name">
                              {patient.first_name} {patient.last_name}
                            </span>
                            <span className="patient-doc">
                              {patient.document_id}
                              {age !== null ? ` · ${age} años` : ''}
                            </span>
                          </div>
                        </td>

                      <td>
                        <div className="phone-wa-cell">
                          <span>{patient.phone}</span>
                          <a
                            href={`https://wa.me/${patient.phone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="wa-btn"
                            title="Abrir chat en WhatsApp"
                          >
                            <MessageCircle size={13} aria-hidden="true" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </td>

                      <td>{patient.email || '—'}</td>

                      <td>
                        {patient.anamnesis?.has_medical_alerts ? (
                          <span className="badge badge-danger">
                            <AlertTriangle size={13} aria-hidden="true" />
                            Alerta Médica
                          </span>
                        ) : (
                          <span className="badge badge-neutral">
                            Sin alertas
                          </span>
                        )}
                      </td>

                      <td>
                        <span
                          className={`badge ${
                            patient.is_active ? 'badge-success' : 'badge-neutral'
                          }`}
                        >
                          {patient.is_active ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>

                      <td>
                        <div className="row-actions">
                          <Link
                            to={`/patients/${patient.id}`}
                            className="btn-icon-sm"
                          >
                            <Eye size={14} aria-hidden="true" />
                            <span>Ver Ficha</span>
                          </Link>

                          <button
                            type="button"
                            className="btn-icon-sm"
                            onClick={() => handleOpenEdit(patient)}
                          >
                            <Edit3 size={14} aria-hidden="true" />
                            <span>Editar</span>
                          </button>

                          <button
                            type="button"
                            className={`btn-icon-sm ${
                              patient.is_active ? 'btn-icon-danger' : ''
                            }`}
                            onClick={() => handleToggleStatus(patient)}
                            disabled={togglingId === patient.id}
                          >
                            {patient.is_active ? (
                              <>
                                <UserX size={14} aria-hidden="true" />
                                <span>Desactivar</span>
                              </>
                            ) : (
                              <>
                                <RotateCcw size={14} aria-hidden="true" />
                                <span>Reactivar</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <span>
                Mostrando {startItem}–{endItem} de {total} pacientes
              </span>

              <div className="pagination-actions">
                <button
                  type="button"
                  className="btn-outline"
                  disabled={!hasPrev}
                  onClick={() => {
                    setLoading(true)
                    setSkip((prev) => Math.max(0, prev - PAGE_LIMIT))
                  }}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  disabled={!hasNext}
                  onClick={() => {
                    setLoading(true)
                    setSkip((prev) => prev + PAGE_LIMIT)
                  }}
                >
                  Siguiente
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {modalOpen && (
        <PatientFormModal
          key={editingPatient ? `edit-${editingPatient.id}` : 'create-new'}
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSaved={triggerReload}
          patient={editingPatient}
        />
      )}
    </>
  )
}
