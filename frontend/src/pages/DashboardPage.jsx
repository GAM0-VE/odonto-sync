import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Calendar,
  FileText,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

const MODULES = [
  {
    id: 'patients',
    title: 'Pacientes y Anamnesis',
    description:
      'Registra fichas clínicas, antecedentes médicos relevantes, alertas clínicas y evoluciones con PDF/WhatsApp.',
    to: '/patients',
    ctaLabel: 'Ir al módulo de Pacientes',
    active: true,
    icon: Users,
  },
  {
    id: 'templates',
    title: 'Plantillas de Indicaciones',
    description:
      'Reutiliza indicaciones post-tratamiento, personaliza categorías y agiliza la entrega de cuidados.',
    to: '/templates',
    ctaLabel: 'Ir a Plantillas',
    active: true,
    icon: FileText,
  },
  {
    id: 'appointments',
    title: 'Agenda de Citas',
    description:
      'Organiza turnos diarios, sincroniza eventos con Google Calendar y automatiza recordatorios por correo.',
    active: false,
    icon: Calendar,
  },
]

export function DashboardPage() {
  const { user } = useAuth()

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
            backend en FastAPI + MySQL. Ya puedes gestionar pacientes,
            evoluciones clínicas con PDF/WhatsApp y tus plantillas de
            indicaciones.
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

      <section aria-labelledby="modules-heading">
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
                  <span
                    className={`module-badge ${
                      module.active ? 'module-badge-active' : ''
                    }`}
                  >
                    {module.active ? 'Disponible' : 'Próximamente'}
                  </span>
                </div>
                <h3>{module.title}</h3>
                <p>{module.description}</p>
                {module.active ? (
                  <Link
                    to={module.to}
                    className="module-link-btn module-link-active"
                  >
                    <span>{module.ctaLabel}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="module-link-btn"
                    disabled
                  >
                    <span>Disponible en siguiente fase</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                )}
              </article>
            )
          })}
        </div>
      </section>
    </>
  )
}
