import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  BellRing,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  FileCheck2,
  FilePlus2,
  Mail,
  MessageCircle,
  Plus,
  Trash2,
} from 'lucide-react'
import { AppointmentFormModal } from '../components/AppointmentFormModal'
import { ClinicalRecordFormModal } from '../components/ClinicalRecordFormModal'
import { CustomSelect } from '../components/CustomSelect'
import {
  deleteAppointment,
  downloadAppointmentIcs,
  getAppointmentGoogleCalendarLink,
  getAppointmentWhatsAppReminder,
  getAppointments,
  sendAppointmentReminderEmail,
  updateAppointmentStatus,
} from '../services/appointmentService'
import {
  APPOINTMENT_STATUS_META,
  APPOINTMENT_STATUS_OPTIONS,
  formatDayHeading,
  formatLocalDate,
  formatLocalTime,
  formatTimeRange,
  formatWeekHeading,
  getDayBounds,
  getWeekBounds,
  isSameDay,
  parseLocalDateTime,
} from '../utils/appointmentUtils'
import { extractApiError } from '../utils/errorMessages'
import '../styles/appointments.css'
import '../styles/integrations.css'

export function AppointmentsPage() {
  const [viewMode, setViewMode] = useState('day') // 'day' | 'week'
  const [today] = useState(() => new Date())
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [statusFilter, setStatusFilter] = useState('')
  const [appointments, setAppointments] = useState([])
  const [loadedQueryKey, setLoadedQueryKey] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [feedbackMessage, setFeedbackMessage] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const [appointmentModalOpen, setAppointmentModalOpen] = useState(false)
  const [editingAppointment, setEditingAppointment] = useState(null)
  const [modalInitialDate, setModalInitialDate] = useState(null)

  const [recordTargetAppointment, setRecordTargetAppointment] = useState(null)
  const [updatingStatusId, setUpdatingStatusId] = useState(null)
  const [loadingWaId, setLoadingWaId] = useState(null)
  const [sendingEmailId, setSendingEmailId] = useState(null)
  const [loadingGcalId, setLoadingGcalId] = useState(null)
  const [downloadingIcsId, setDownloadingIcsId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  const periodBounds = useMemo(() => {
    return viewMode === 'week'
      ? getWeekBounds(selectedDate)
      : getDayBounds(selectedDate)
  }, [viewMode, selectedDate])

  // Estado de carga derivado: evita cargas colgadas cuando el rango no cambia
  const queryKey = `${periodBounds.startStr}|${periodBounds.endStr}|${statusFilter}|${refreshTick}`
  const loading = loadedQueryKey !== queryKey

  useEffect(() => {
    let isMounted = true

    getAppointments({
      start_date: periodBounds.startStr,
      end_date: periodBounds.endStr,
      status: statusFilter || undefined,
    })
      .then((list) => {
        if (isMounted) {
          setAppointments(Array.isArray(list) ? list : [])
          setErrorMessage('')
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(
            extractApiError(error, 'No se pudo cargar la agenda de citas.'),
          )
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoadedQueryKey(queryKey)
        }
      })

    return () => {
      isMounted = false
    }
  }, [queryKey, periodBounds.startStr, periodBounds.endStr, statusFilter])

  const triggerReload = () => {
    setRefreshTick((prev) => prev + 1)
  }

  const handleNavigatePeriod = (direction) => {
    setSelectedDate((prev) => {
      const stepDays = viewMode === 'week' ? 7 * direction : direction
      return new Date(
        prev.getFullYear(),
        prev.getMonth(),
        prev.getDate() + stepDays,
      )
    })
  }

  const handleGoToday = () => {
    const currentNow = new Date()
    const targetBounds =
      viewMode === 'week' ? getWeekBounds(currentNow) : getDayBounds(currentNow)

    // Si ya estamos viendo el día o semana actual, refresca la lista sin bloquear
    if (
      targetBounds.startStr === periodBounds.startStr &&
      targetBounds.endStr === periodBounds.endStr
    ) {
      setRefreshTick((prev) => prev + 1)
      return
    }

    setSelectedDate(currentNow)
  }

  const handleViewModeChange = (nextMode) => {
    if (nextMode === viewMode) return
    setViewMode(nextMode)
  }

  const handleStatusChange = async (appointmentId, nextStatus) => {
    setUpdatingStatusId(appointmentId)
    setErrorMessage('')

    try {
      await updateAppointmentStatus(appointmentId, nextStatus)
      triggerReload()
    } catch (error) {
      setErrorMessage(
        extractApiError(error, 'No se pudo actualizar el estado de la cita.'),
      )
    } finally {
      setUpdatingStatusId(null)
    }
  }

  const handleWhatsAppReminder = async (appointment) => {
    setLoadingWaId(appointment.id)
    setErrorMessage('')
    setFeedbackMessage('')

    try {
      const data = await getAppointmentWhatsAppReminder(appointment.id)
      window.open(data.whatsapp_url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudo generar el recordatorio por WhatsApp.',
        ),
      )
    } finally {
      setLoadingWaId(null)
    }
  }

  const handleSendReminderEmail = async (appointment) => {
    setSendingEmailId(appointment.id)
    setErrorMessage('')
    setFeedbackMessage('')

    try {
      const res = await sendAppointmentReminderEmail(appointment.id)
      setFeedbackMessage(`Recordatorio enviado correctamente a ${res.email}.`)
      triggerReload()
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudo enviar el recordatorio por correo.',
        ),
      )
    } finally {
      setSendingEmailId(null)
    }
  }

  const handleOpenGoogleCalendar = async (appointment) => {
    setLoadingGcalId(appointment.id)
    setErrorMessage('')

    try {
      const res = await getAppointmentGoogleCalendarLink(appointment.id)
      window.open(res.google_calendar_url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudo generar el enlace de Google Calendar.',
        ),
      )
    } finally {
      setLoadingGcalId(null)
    }
  }

  const handleDownloadIcs = async (appointment) => {
    setDownloadingIcsId(appointment.id)
    setErrorMessage('')

    try {
      await downloadAppointmentIcs(appointment.id, `cita_${appointment.id}.ics`)
    } catch (error) {
      setErrorMessage(
        extractApiError(error, 'No se pudo descargar el archivo .ics.'),
      )
    } finally {
      setDownloadingIcsId(null)
    }
  }

  const handleDeleteAppointment = async (appointment) => {
    const patientName = appointment.patient
      ? `${appointment.patient.first_name} ${appointment.patient.last_name}`
      : 'este paciente'
    const confirmed = window.confirm(
      `¿Eliminar la cita de ${patientName} (${formatTimeRange(appointment.start_time, appointment.end_time)})? Las evoluciones clínicas asociadas se conservarán.`,
    )
    if (!confirmed) return

    setDeletingId(appointment.id)
    setErrorMessage('')

    try {
      await deleteAppointment(appointment.id)
      triggerReload()
    } catch (error) {
      setErrorMessage(
        extractApiError(error, 'No se pudo eliminar la cita.'),
      )
    } finally {
      setDeletingId(null)
    }
  }

  const openCreateModal = (dateStr = null) => {
    setEditingAppointment(null)
    setModalInitialDate(dateStr || formatLocalDate(selectedDate))
    setAppointmentModalOpen(true)
  }

  const openEditModal = (appointment) => {
    setEditingAppointment(appointment)
    setModalInitialDate(null)
    setAppointmentModalOpen(true)
  }

  // Contadores rápidos del período visible
  const summaryCounts = useMemo(() => {
    return appointments.reduce(
      (acc, item) => {
        acc.total += 1
        if (item.status === 'confirmed') acc.confirmed += 1
        else if (item.status === 'completed') acc.completed += 1
        else if (item.status === 'scheduled') acc.scheduled += 1
        return acc
      },
      { total: 0, confirmed: 0, completed: 0, scheduled: 0 },
    )
  }, [appointments])

  const periodTitle =
    viewMode === 'week'
      ? formatWeekHeading(periodBounds.start, periodBounds.end)
      : formatDayHeading(selectedDate)

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Agenda de Citas</h1>
          <p className="page-subtitle">
            Control de turnos diarios y semanales, disponibilidad clínica y
            recordatorios por WhatsApp.
          </p>
        </div>

        <div className="hero-actions">
          <Link to="/integrations" className="btn-outline">
            <BellRing size={16} aria-hidden="true" />
            <span>Automatizaciones</span>
          </Link>

          <button
            type="button"
            className="btn-primary"
            onClick={() => openCreateModal()}
          >
            <Plus size={18} aria-hidden="true" />
            <span>Nueva Cita</span>
          </button>
        </div>
      </header>

      {/* Barra de controles temporales, vista y filtro de estado */}
      <section className="card-surface agenda-toolbar" aria-label="Controles de agenda">
        <div className="agenda-nav-group">
          <div className="date-nav-buttons">
            <button
              type="button"
              className="btn-outline"
              onClick={() => handleNavigatePeriod(-1)}
              aria-label="Período anterior"
            >
              <ChevronLeft size={16} aria-hidden="true" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={handleGoToday}
            >
              Hoy
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => handleNavigatePeriod(1)}
              aria-label="Período siguiente"
            >
              <span>Siguiente</span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>

          <h2 className="agenda-period-title">{periodTitle}</h2>
        </div>

        <div className="agenda-filters-group">
          <div className="segmented-control" role="group" aria-label="Modo de vista">
            <button
              type="button"
              className={`segmented-btn ${viewMode === 'day' ? 'is-active' : ''}`}
              onClick={() => handleViewModeChange('day')}
            >
              Día
            </button>
            <button
              type="button"
              className={`segmented-btn ${viewMode === 'week' ? 'is-active' : ''}`}
              onClick={() => handleViewModeChange('week')}
            >
              Semana
            </button>
          </div>

          <CustomSelect
            className="status-filter-select"
            value={statusFilter}
            onChange={(nextStatus) => {
              setStatusFilter(nextStatus)
            }}
            ariaLabel="Filtrar por estado"
            placeholder="Todos los estados"
            options={[
              { value: '', label: 'Todos los estados' },
              ...APPOINTMENT_STATUS_OPTIONS,
            ]}
          />
        </div>
      </section>

      {/* Resumen discreto de contadores del período */}
      <section className="agenda-stats-row" aria-label="Resumen del período">
        <div className="agenda-stat-chip">
          <span>Total</span>
          <strong>{summaryCounts.total}</strong>
        </div>
        <div className="agenda-stat-chip">
          <span>Confirmadas</span>
          <strong>{summaryCounts.confirmed}</strong>
        </div>
        <div className="agenda-stat-chip">
          <span>Completadas</span>
          <strong>{summaryCounts.completed}</strong>
        </div>
        <div className="agenda-stat-chip">
          <span>Pendientes</span>
          <strong>{summaryCounts.scheduled}</strong>
        </div>
      </section>

      {errorMessage && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {feedbackMessage && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{feedbackMessage}</span>
        </div>
      )}

      {loading ? (
        <section className="card-surface empty-state" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <p>Cargando agenda de citas...</p>
        </section>
      ) : viewMode === 'day' ? (
        /* Vista Diaria */
        appointments.length === 0 ? (
          <section className="card-surface empty-state">
            <Calendar size={36} aria-hidden="true" />
            <h3>No hay citas para este día</h3>
            <p>
              {statusFilter
                ? 'Prueba quitando el filtro de estado o agenda un nuevo turno.'
                : 'La agenda está libre para esta fecha. Puedes agendar una cita con un clic.'}
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => openCreateModal()}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Agendar cita para este día</span>
            </button>
          </section>
        ) : (
          <section className="day-agenda-list" aria-label="Citas del día">
            {appointments.map((appt) => {
              const statusMeta =
                APPOINTMENT_STATUS_META[appt.status] ||
                APPOINTMENT_STATUS_META.scheduled
              const patient = appt.patient

              return (
                <article
                  key={appt.id}
                  className={`card-surface day-appointment-row ${statusMeta.borderClass}`}
                >
                  <div className="day-time-column">
                    <span className="day-time-start">
                      {formatLocalTime(appt.start_time)}
                    </span>
                    <span className="day-time-end">
                      {formatLocalTime(appt.end_time)}
                    </span>
                  </div>

                  <div className="day-appointment-body">
                    <div className="day-appointment-top">
                      <div>
                        <div className="day-patient-row">
                          {patient ? (
                            <Link
                              to={`/patients/${patient.id}`}
                              className="day-patient-link"
                            >
                              {patient.first_name} {patient.last_name}
                            </Link>
                          ) : (
                            <span className="day-patient-link">
                              Paciente #{appt.patient_id}
                            </span>
                          )}

                          {patient?.has_medical_alerts && (
                            <span className="badge badge-danger">
                              <AlertTriangle size={13} aria-hidden="true" />
                              Alerta Médica
                            </span>
                          )}
                        </div>

                        <p className="day-reason">{appt.reason}</p>
                      </div>

                      <div className="day-badges-group">
                        <span className={`appt-badge ${statusMeta.badgeClass}`}>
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
                          handleStatusChange(appt.id, nextStatus)
                        }
                        disabled={updatingStatusId === appt.id}
                        ariaLabel="Cambiar estado de la cita"
                        options={APPOINTMENT_STATUS_OPTIONS}
                      />

                      <button
                        type="button"
                        className="wa-btn wa-btn-action"
                        onClick={() => handleWhatsAppReminder(appt)}
                        disabled={loadingWaId === appt.id}
                      >
                        <MessageCircle size={14} aria-hidden="true" />
                        <span>
                          {loadingWaId === appt.id ? 'Abriendo...' : 'WhatsApp'}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="btn-icon-sm btn-accent-soft"
                        onClick={() => setRecordTargetAppointment(appt)}
                      >
                        <FilePlus2 size={14} aria-hidden="true" />
                        <span>Evolución</span>
                      </button>

                      <button
                        type="button"
                        className="btn-icon-sm"
                        onClick={() => openEditModal(appt)}
                      >
                        <Edit3 size={14} aria-hidden="true" />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        className="btn-icon-sm btn-icon-danger"
                        onClick={() => handleDeleteAppointment(appt)}
                        disabled={deletingId === appt.id}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>
                          {deletingId === appt.id ? 'Eliminando...' : 'Eliminar'}
                        </span>
                      </button>
                    </div>

                    <div className="appt-sync-actions-row">
                      <button
                        type="button"
                        className="btn-icon-sm"
                        onClick={() => handleSendReminderEmail(appt)}
                        disabled={!patient?.email || sendingEmailId === appt.id}
                        title={
                          !patient?.email
                            ? 'El paciente no tiene correo registrado'
                            : appt.reminder_sent
                              ? 'Ya se envió un recordatorio; clic para reenviar'
                              : 'Enviar recordatorio con invitación .ics por correo'
                        }
                      >
                        <Mail size={14} aria-hidden="true" />
                        <span>
                          {sendingEmailId === appt.id
                            ? 'Enviando...'
                            : appt.reminder_sent
                              ? 'Reenviar correo'
                              : 'Enviar correo'}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="btn-icon-sm"
                        onClick={() => handleOpenGoogleCalendar(appt)}
                        disabled={loadingGcalId === appt.id}
                      >
                        <CalendarPlus size={14} aria-hidden="true" />
                        <span>
                          {loadingGcalId === appt.id
                            ? 'Abriendo...'
                            : 'Google Calendar'}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="btn-icon-sm"
                        onClick={() => handleDownloadIcs(appt)}
                        disabled={downloadingIcsId === appt.id}
                      >
                        <Download size={14} aria-hidden="true" />
                        <span>
                          {downloadingIcsId === appt.id
                            ? 'Descargando...'
                            : '.ics'}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </section>
        )
      ) : (
        /* Vista Semanal (Lunes a Domingo) */
        <section className="week-grid" aria-label="Agenda semanal">
          {periodBounds.days.map((day) => {
            const isToday = isSameDay(day, today)
            const dayAppointments = appointments.filter((appt) =>
              isSameDay(parseLocalDateTime(appt.start_time), day),
            )
            const weekdayName = day.toLocaleDateString('es-ES', {
              weekday: 'short',
            })

            return (
              <div
                key={formatLocalDate(day)}
                className={`card-surface week-day-column ${
                  isToday ? 'is-today' : ''
                }`}
              >
                <header className="week-day-header">
                  <div>
                    <span className="week-day-name">{weekdayName}</span>
                    <div className="week-day-number-row">
                      <strong className="week-day-number">
                        {day.getDate()}
                      </strong>
                      <span className="week-day-count">
                        {dayAppointments.length}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="week-add-btn"
                    onClick={() => openCreateModal(formatLocalDate(day))}
                    title={`Agendar cita el ${day.getDate()}`}
                    aria-label={`Agendar cita el ${day.toLocaleDateString('es-ES')}`}
                  >
                    <Plus size={15} />
                  </button>
                </header>

                <div className="week-day-items">
                  {dayAppointments.length === 0 ? (
                    <span className="week-empty-label">Sin citas</span>
                  ) : (
                    dayAppointments.map((appt) => {
                      const statusMeta =
                        APPOINTMENT_STATUS_META[appt.status] ||
                        APPOINTMENT_STATUS_META.scheduled
                      const patient = appt.patient

                      return (
                        <button
                          key={appt.id}
                          type="button"
                          className={`week-appt-card ${statusMeta.borderClass}`}
                          onClick={() => {
                            setSelectedDate(day)
                            setViewMode('day')
                          }}
                          title="Ver y gestionar cita en vista diaria"
                        >
                          <div className="week-appt-time-row">
                            <span className="week-appt-time">
                              <Clock size={12} aria-hidden="true" />
                              {formatLocalTime(appt.start_time)}
                            </span>
                            {patient?.has_medical_alerts && (
                              <AlertTriangle
                                size={13}
                                className="week-alert-icon"
                                aria-label="Paciente con alerta médica"
                              />
                            )}
                          </div>

                          <span className="week-appt-patient">
                            {patient
                              ? `${patient.first_name} ${patient.last_name}`
                              : `Paciente #${appt.patient_id}`}
                          </span>

                          <span className="week-appt-reason">
                            {appt.reason}
                          </span>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </section>
      )}

      {appointmentModalOpen && (
        <AppointmentFormModal
          key={
            editingAppointment
              ? `appt-edit-${editingAppointment.id}`
              : `appt-new-${modalInitialDate || 'today'}`
          }
          isOpen={appointmentModalOpen}
          onClose={() => setAppointmentModalOpen(false)}
          onSaved={triggerReload}
          appointment={editingAppointment}
          initialDate={modalInitialDate}
        />
      )}

      {recordTargetAppointment && (
        <ClinicalRecordFormModal
          key={`rec-from-appt-${recordTargetAppointment.id}`}
          isOpen={Boolean(recordTargetAppointment)}
          onClose={() => setRecordTargetAppointment(null)}
          onSaved={triggerReload}
          patientId={recordTargetAppointment.patient_id}
          appointmentId={recordTargetAppointment.id}
          initialProcedure={recordTargetAppointment.reason}
          initialVisitDate={recordTargetAppointment.start_time}
        />
      )}
    </>
  )
}
