import {
  ArrowRight,
  Calendar,
  FileText,
  LogOut,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import '../styles/auth.css'

const MODULES = [
  {
    id: 'patients',
    title: 'Pacientes y Anamnesis',
    description:
      'Registra fichas clínicas, antecedentes médicos relevantes, alergias y contacto directo por WhatsApp.',
    status: 'Próximo módulo',
    icon: Users,
  },
  {
    id: 'appointments',
    title: 'Agenda de Citas',
    description:
      'Organiza turnos diarios, sincroniza eventos con Google Calendar y automatiza recordatorios por correo.',
    status: 'Próximo módulo',
    icon: Calendar,
  },
  {
    id: 'templates',
    title: 'Plantillas de Indicaciones',
    description:
      'Reutiliza indicaciones post-tratamiento, genera hojas de diagnóstico en PDF y compártelas al instante.',
    status: 'Próximo módulo',
    icon: FileText,
  },
]

export function DashboardPage() {
  const { user, logout } = useAuth()

  return (
    <div className="dashboard-shell">
      <header className="dashboard-topbar">
        <div className="topbar-brand">
          <div className="brand-badge brand-badge-sm" aria-hidden="true">
            <Stethoscope size={20} />
          </div>
          <div>
            <span className="topbar-title">OdontoSync</span>
            <span className="topbar-clinic">
              {user?.clinic_name || 'Consultorio Odontológico'}
            </span>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="doctor-pill">
            <span className="doctor-name">{user?.full_name}</span>
            <span className="doctor-specialty">
              {user?.specialty || 'Odontología General'}
            </span>
          </div>
          <button
            type="button"
            className="btn-outline"
            onClick={logout}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </header>

      <main className="dashboard-main">
        <section className="welcome-banner">
          <div className="welcome-copy">
            <span className="status-chip">
              <ShieldCheck size={15} aria-hidden="true" />
              Sesión clínica activa
            </span>
            <h1>Bienvenido/a, {user?.full_name}</h1>
            <p>
              Tu entorno de trabajo está autenticado con JWT y conectado al
              backend en FastAPI + MySQL. Selecciona un módulo para continuar
              cuando esté habilitado.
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

        <section className="modules-section" aria-labelledby="modules-heading">
          <h2 id="modules-heading" className="section-title">
            Módulos del MVP OdontoSync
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
                    <span className="module-badge">{module.status}</span>
                  </div>
                  <h3>{module.title}</h3>
                  <p>{module.description}</p>
                  <button
                    type="button"
                    className="module-link-btn"
                    disabled
                  >
                    <span>Disponible en siguiente fase</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </article>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}
