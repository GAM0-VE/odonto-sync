import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Calendar,
  FileText,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { getAppointments } from '../services/appointmentService'
import { getIntegrationStatus } from '../services/integrationService'
import {
  APPOINTMENT_STATUS_META,
  formatTimeRange,
  getDayBounds,
} from '../utils/appointmentUtils'
import '../styles/appointments.css'
import '../styles/integrations.css'

const MODULES = [
  {
    id: 'patients',
    title: 'Pacientes y Anamnesis',
    description:
      'Registra fichas clínicas, antecedentes médicos relevantes, alertas clínicas y evoluciones con PDF/WhatsApp.',
    to: '/patients',
    ctaLabel: 'Ir al módulo de Pacientes',
    icon: Users,
  },
  {
    id: 'appointments',
    title: 'Agenda de Citas',
    description:
      'Organiza turnos diarios y semanales, valida disponibilidad y comparte por WhatsApp, correo o .ics.',
    to: '/appointments',
    ctaLabel: 'Ir a la Agenda',
    icon: Calendar,
  },
  {
    id: 'templates',
    title: 'Plantillas de Indicaciones',
    description:
      'Reutiliza indicaciones post-tratamiento, personaliza categorías y agiliza la entrega de cuidados.',
    to: '/templates',
    ctaLabel: 'Ir a Plantillas',
    icon: FileText,
  },
]

export function DashboardPage() {
  const { user } = useAuth()

  const [todayAppointments, setTodayAppointments] = useState([])
  const [loadingToday, setLoadingToday] = useState(true)
  const [integrationStatus, setIntegrationStatus] = useState(null)

  useEffect(() => {
    let isMounted = true
    const { startStr, endStr } = getDayBounds(new Date())

    Promise.allSettled([
      getAppointments({ start_date: startStr, end_date: endStr }),
      getIntegrationStatus(),
    ])
      .then(([apptResult, integResult]) => {
        if (!isMounted) return

        if (apptResult.status === 'fulfilled') {
          setTodayAppointments(
            Array.isArray(apptResult.value) ? apptResult.value : [],
          )
        } else {
          setTodayAppointments([])
        }

        if (integResult.status === 'fulfilled') {
          setIntegrationStatus(integResult.value)
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoadingToday(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [])

  return (
    <>
      <section className="welcome-banner">
        <div className="welcome-copy">
          <span className="status-chip">
            <ShieldCheck size={15} aria-hidden="true" />
            Sesión clínica activa
          </span>
          <h1>Bienvenido/a, {user?.full_name}</h1>
          <p>
            Tu entorno de trabajo está autenticado con JWT y conectado al
            backend en FastAPI + MySQL. Gestiona pacientes, evoluciones con
            PDF/WhatsApp, plantillas rápidas, agenda clínica y recordatorios
            automáticos.
          </p>
        </div>

        <div className="welcome-meta">
          <div>
            <span className="meta-label">Correo registrado</span>
            <strong>{user?.email}</strong>
          </div>
          <div>
            <span className="meta-label">Consultorio</span>
            <strong>{user?.clinic_name || 'Sin especificar'}</strong>
          </div>
        </div>
      </section>

      {integrationStatus && (
        <section
          className="card-surface dashboard-automation-bar"
          aria-label="Estado de automatizaciones"
        >
          <div className="dashboard-automation-info">
            <div className="module-icon" aria-hidden="true">
              <BellRing size={20} />
            </div>
            <div>
              <strong>Recordatorios automáticos y Feed .ics</strong>
              <p className="page-subtitle">
                {integrationStatus.scheduler_running &&
                integrationStatus.smtp_configured
                  ? `Activos (${integrationStatus.reminder_hours_before} h antes · ${integrationStatus.smtp_user})`
                  : integrationStatus.scheduler_running
                    ? 'Motor APScheduler activo · Falta configurar credenciales SMTP en .env'
                    : 'Motor de recordatorios detenido'}
              </p>
            </div>
          </div>

          <div className="hero-actions">
            <span
              className={`badge ${
                integrationStatus.scheduler_running &&
                integrationStatus.smtp_configured
                  ? 'badge-success'
                  : 'badge-neutral'
              }`}
            >
              {integrationStatus.scheduler_running &&
              integrationStatus.smtp_configured
                ? 'SMTP + Scheduler Activos'
                : 'Configuración / Feed .ics'}
            </span>
            <Link to="/integrations" className="btn-outline">
              <span>Ir a Automatizaciones</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}

      <section
        className="card-surface dashboard-today-card"
        aria-labelledby="today-appointments-heading"
      >
        <div className="dashboard-today-header">
          <div>
            <h2 id="today-appointments-heading">Próximas citas de hoy</h2>
            <p className="page-subtitle">
              Resumen de turnos agendados para la jornada actual.
            </p>
          </div>
          <Link to="/appointments" className="btn-outline">
            <Calendar size={16} aria-hidden="true" />
            <span>Ver agenda completa</span>
          </Link>
        </div>

        {loadingToday ? (
          <p className="page-subtitle">Cargando citas de hoy...</p>
        ) : todayAppointments.length === 0 ? (
          <p className="page-subtitle">
            No tienes citas programadas para hoy.{' '}
            <Link to="/appointments">Agendar una cita</Link>
          </p>
        ) : (
          <div className="dashboard-today-list">
            {todayAppointments.map((appt) => {
              const statusMeta =
                APPOINTMENT_STATUS_META[appt.status] ||
                APPOINTMENT_STATUS_META.scheduled
              const patient = appt.patient

              return (
                <div key={appt.id} className="dashboard-today-item">
                  <div className="dashboard-today-left">
                    <span className="dashboard-today-time">
                      {formatTimeRange(appt.start_time, appt.end_time)}
                    </span>

                    <div>
                      <div className="row-actions">
                        {patient ? (
                          <Link
                            to={`/patients/${patient.id}`}
                            className="patient-full-name"
                          >
                            {patient.first_name} {patient.last_name}
                          </Link>
                        ) : (
                          <span className="patient-full-name">
                            Paciente #{appt.patient_id}
                          </span>
                        )}

                        {patient?.has_medical_alerts && (
                          <span className="badge badge-danger">
                            <AlertTriangle size={12} aria-hidden="true" />
                            Alerta Médica
                          </span>
                        )}
                      </div>
                      <span className="page-subtitle">{appt.reason}</span>
                    </div>
                  </div>

                  <span className={`appt-badge ${statusMeta.badgeClass}`}>
                    {statusMeta.label}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="modules-heading">
        <h2 id="modules-heading" className="section-title">
          Módulos de OdontoSync
        </h2>
        <div className="modules-grid">
          {MODULES.map((module) => {
            const Icon = module.icon
            return (
              <article key={module.id} className="module-card">
                <div className="module-card-top">
                  <div className="module-icon" aria-hidden="true">
                    <Icon size={22} />
                  </div>
                  <span className="module-badge module-badge-active">
                    Disponible
                  </span>
                </div>
                <h3>{module.title}</h3>
                <p>{module.description}</p>
                <Link
                  to={module.to}
                  className="module-link-btn module-link-active"
                >
                  <span>{module.ctaLabel}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </article>
            )
          })}
        </div>
      </section>
    </>
  )
}
