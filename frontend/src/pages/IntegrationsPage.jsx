import { useEffect, useState } from 'react'
import {
  AlertCircle,
  BellRing,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Globe,
  Info,
  Mail,
  Play,
  RefreshCw,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import {
  getIntegrationStatus,
  runRemindersNow,
} from '../services/integrationService'
import { extractApiError } from '../utils/errorMessages'
import '../styles/integrations.css'

export function IntegrationsPage() {
  const { user } = useAuth()
  const [statusData, setStatusData] = useState(null)
  const [refreshTick, setRefreshTick] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const [runningReminders, setRunningReminders] = useState(false)
  const [runResult, setRunResult] = useState(null)
  const [runError, setRunError] = useState('')

  const [copiedUrl, setCopiedUrl] = useState(false)
  const [showGuide, setShowGuide] = useState(true)

  const queryKey = `integrations|${refreshTick}`
  const loading = loadedKey !== queryKey

  useEffect(() => {
    let isMounted = true

    getIntegrationStatus()
      .then((data) => {
        if (isMounted) {
          setStatusData(data)
          setErrorMessage('')
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(
            extractApiError(
              error,
              'No se pudo obtener el estado de integraciones.',
            ),
          )
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoadedKey(queryKey)
        }
      })

    return () => {
      isMounted = false
    }
  }, [queryKey])

  const handleRunReminders = async () => {
    setRunningReminders(true)
    setRunError('')
    setRunResult(null)

    try {
      const result = await runRemindersNow()
      setRunResult(result)
    } catch (error) {
      setRunError(
        extractApiError(
          error,
          'No se pudo ejecutar la revisión manual de recordatorios.',
        ),
      )
    } finally {
      setRunningReminders(false)
    }
  }

  const handleCopyFeedUrl = async () => {
    if (!statusData?.calendar_feed_url) return

    try {
      await navigator.clipboard.writeText(statusData.calendar_feed_url)
      setCopiedUrl(true)
      setTimeout(() => {
        setCopiedUrl(false)
      }, 2000)
    } catch {
      setRunError('No se pudo copiar automáticamente al portapapeles.')
    }
  }

  const feedUrl = statusData?.calendar_feed_url || ''
  const isLocalFeed =
    feedUrl.includes('localhost') || feedUrl.includes('127.0.0.1')

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Integraciones y Automatizaciones</h1>
          <p className="page-subtitle">
            Configura los recordatorios automáticos para tus pacientes y
            sincroniza tu agenda con Google Calendar, Apple Calendar o Outlook.
          </p>
        </div>

        <button
          type="button"
          className="btn-outline"
          onClick={() => setRefreshTick((prev) => prev + 1)}
          disabled={loading}
        >
          <RefreshCw size={16} aria-hidden="true" />
          <span>Actualizar estado</span>
        </button>
      </header>

      {errorMessage && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {loading ? (
        <section
          className="card-surface empty-state"
          role="status"
          aria-live="polite"
        >
          <div className="spinner" aria-hidden="true" />
          <p>Consultando estado de servicios...</p>
        </section>
      ) : (
        statusData && (
          <div className="integrations-grid">
            {/* Tarjeta 1: Recordatorios Automáticos por Correo */}
            <section
              className="card-surface integration-card"
              aria-labelledby="smtp-card-title"
            >
              <div className="integration-card-header">
                <div className="integration-title-wrap">
                  <div className="module-icon" aria-hidden="true">
                    <BellRing size={22} />
                  </div>
                  <div>
                    <h2 id="smtp-card-title">
                      Recordatorios Automáticos por Correo
                    </h2>
                    <p className="page-subtitle">
                      Envío automático previo a cada cita
                    </p>
                  </div>
                </div>
              </div>

              <div className="integration-status-list">
                <div className="integration-status-row">
                  <span className="status-row-label">
                    <Clock size={15} aria-hidden="true" />
                    Recordatorios automáticos
                  </span>
                  <span
                    className={`badge ${
                      statusData.scheduler_running
                        ? 'badge-success'
                        : 'badge-danger'
                    }`}
                  >
                    {statusData.scheduler_running ? 'Activo' : 'Detenido'}
                  </span>
                </div>

                <div className="integration-status-row">
                  <div className="status-row-stack">
                    <span className="status-row-label">
                      <Mail size={15} aria-hidden="true" />
                      Correo emisor del sistema
                    </span>
                    <span className="field-hint">
                      Cuenta utilizada para enviar los recordatorios automáticos
                    </span>
                  </div>
                  <span
                    className={`badge ${
                      statusData.smtp_configured
                        ? 'badge-success'
                        : 'badge-neutral'
                    }`}
                  >
                    {statusData.smtp_configured
                      ? `Conectado (${statusData.smtp_user})`
                      : 'Pendiente de configurar'}
                  </span>
                </div>

                <div className="integration-status-row">
                  <div className="status-row-stack">
                    <span className="status-row-label">
                      <Mail size={15} aria-hidden="true" />
                      {user?.clinic_email
                        ? 'Correo del consultorio (respuestas)'
                        : 'Correo de tu cuenta (respuestas)'}
                    </span>
                    <span className="field-hint">
                      {user?.clinic_email
                        ? 'Las respuestas de tus pacientes llegarán al correo configurado en Mi Consultorio'
                        : 'Las respuestas llegarán al correo de tu cuenta (puedes personalizarlo en Mi Consultorio)'}
                    </span>
                  </div>
                  <span className="integration-meta-value">
                    {user?.clinic_email || user?.email || 'No disponible'}
                  </span>
                </div>

                <div className="integration-status-row">
                  <span className="status-row-label">
                    <Globe size={15} aria-hidden="true" />
                    Zona horaria y ventana
                  </span>
                  <span className="integration-meta-value">
                    {statusData.timezone} · Cada{' '}
                    {statusData.reminder_interval_minutes} min (
                    {statusData.reminder_hours_before} h antes)
                  </span>
                </div>
              </div>

              <p className="integration-note">
                Cada correo enviado incluye automáticamente la invitación de
                calendario adjunta para que el paciente agregue su cita a Google
                Calendar, Apple Calendar u Outlook con un clic.
              </p>

              {runError && (
                <div className="alert alert-error" role="alert">
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>{runError}</span>
                </div>
              )}

              {runResult && (
                <div className="reminder-metrics-box" role="status">
                  <span className="metrics-title">
                    Resultado de la última revisión manual
                  </span>
                  <div className="reminder-metrics-grid">
                    <div className="metric-pill">
                      <span>Revisadas</span>
                      <strong>{runResult.checked}</strong>
                    </div>
                    <div className="metric-pill is-success">
                      <span>Enviadas</span>
                      <strong>{runResult.sent}</strong>
                    </div>
                    <div className="metric-pill">
                      <span>Sin correo</span>
                      <strong>{runResult.skipped_no_email}</strong>
                    </div>
                    <div
                      className={`metric-pill ${
                        runResult.errors > 0 ? 'is-danger' : ''
                      }`}
                    >
                      <span>Errores</span>
                      <strong>{runResult.errors}</strong>
                    </div>
                  </div>
                </div>
              )}

              <div className="integration-card-footer">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleRunReminders}
                  disabled={runningReminders}
                >
                  <Play size={16} aria-hidden="true" />
                  <span>
                    {runningReminders
                      ? 'Revisando citas...'
                      : 'Ejecutar revisión de recordatorios ahora'}
                  </span>
                </button>
              </div>
            </section>

            {/* Tarjeta 2: Suscripción de Calendario en Vivo (.ics) */}
            <section
              className="card-surface integration-card"
              aria-labelledby="ics-card-title"
            >
              <div className="integration-card-header">
                <div className="integration-title-wrap">
                  <div className="module-icon" aria-hidden="true">
                    <Calendar size={22} />
                  </div>
                  <div>
                    <h2 id="ics-card-title">
                      Suscripción de calendario en vivo
                    </h2>
                    <p className="page-subtitle">
                      Compatible con Google Calendar, Apple Calendar y Outlook
                    </p>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="ics-feed-url">
                  Enlace de suscripción de tu agenda
                </label>
                <div className="feed-url-group">
                  <input
                    id="ics-feed-url"
                    type="text"
                    className="field-input"
                    value={feedUrl}
                    readOnly
                    onFocus={(e) => e.target.select()}
                  />
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={handleCopyFeedUrl}
                  >
                    {copiedUrl ? (
                      <>
                        <Check size={16} aria-hidden="true" />
                        <span>¡Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={16} aria-hidden="true" />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="hero-actions">
                <a
                  href={feedUrl}
                  download="odontosync-agenda.ics"
                  className="btn-primary"
                >
                  <Download size={16} aria-hidden="true" />
                  <span>Descargar agenda (.ics)</span>
                </a>
              </div>

              {isLocalFeed && (
                <div className="info-banner" role="note">
                  <Info size={18} aria-hidden="true" />
                  <p>
                    <strong>Modo local:</strong> Actualmente estás en modo
                    local. La suscripción automática desde URL estará disponible
                    al publicar el sistema en internet; mientras tanto puedes
                    añadir citas a Google Calendar con un clic y enviar
                    invitaciones por correo.
                  </p>
                </div>
              )}

              <div className="collapsible-section">
                <button
                  type="button"
                  className="collapsible-trigger"
                  onClick={() => setShowGuide((prev) => !prev)}
                  aria-expanded={showGuide}
                >
                  <span>Cómo suscribirte en 3 pasos</span>
                  {showGuide ? (
                    <ChevronUp size={18} />
                  ) : (
                    <ChevronDown size={18} />
                  )}
                </button>

                {showGuide && (
                  <ol className="guide-steps-list">
                    <li>
                      <strong>Google Calendar:</strong> En el menú lateral ve a{' '}
                      <em>Otros calendarios → + → Desde URL</em> y pega el
                      enlace de tu agenda.
                    </li>
                    <li>
                      <strong>Apple Calendar (iPhone / Mac):</strong> Usa{' '}
                      <em>Archivo → Nueva suscripción a calendario</em> (Mac) o{' '}
                      <em>Ajustes → Calendario → Cuentas → Añadir cuenta</em>{' '}
                      (iPhone).
                    </li>
                    <li>
                      <strong>Outlook:</strong> En Calendario selecciona{' '}
                      <em>Agregar calendario → Suscribirse desde la web</em> y
                      pega la URL.
                    </li>
                  </ol>
                )}
              </div>
            </section>
          </div>
        )
      )}
    </>
  )
}
