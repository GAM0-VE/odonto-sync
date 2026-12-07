import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  BellRing,
  Building2,
  Calendar,
  FileText,
  Home,
  LogOut,
  Menu,
  Moon,
  PlusSquare,
  Share,
  Smartphone,
  Stethoscope,
  Sun,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { usePwaInstall } from '../hooks/usePwaInstall'
import { useTheme } from '../hooks/useTheme'
import { DemoBanner } from './DemoBanner'
import '../styles/layout.css'

export function AppLayout({ children }) {
  const { user, logout } = useAuth()
  const { theme, accent, toggleTheme, setAccent, accentOptions } = useTheme()
  const { canInstall, isIosSafari, isStandalone, promptInstall } = usePwaInstall()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [iosInstallModalOpen, setIosInstallModalOpen] = useState(false)

  const closeSidebar = () => setSidebarOpen(false)

  const handleInstallClick = async () => {
    if (canInstall) {
      closeSidebar()
      await promptInstall()
      return
    }
    if (isIosSafari) {
      closeSidebar()
      setIosInstallModalOpen(true)
    }
  }

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'is-open' : ''}`}
        onClick={closeSidebar}
        aria-hidden="true"
      />

      <aside
        className={`app-sidebar ${sidebarOpen ? 'is-open' : ''}`}
        aria-label="Navegación principal"
      >
        <div className="sidebar-top">
          <div className="sidebar-brand-row">
            <div className="sidebar-brand">
              <div className="brand-badge brand-badge-sm" aria-hidden="true">
                <Stethoscope size={20} />
              </div>
              <div>
                <span className="sidebar-brand-title">OdontoSync</span>
                <span className="sidebar-brand-sub">
                  {user?.clinic_name || 'Consultorio Odontológico'}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="sidebar-close-btn"
              onClick={closeSidebar}
              aria-label="Cerrar menú"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="sidebar-nav">
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
              onClick={closeSidebar}
            >
              <span className="nav-item-label">
                <Home size={18} aria-hidden="true" />
                <span>Inicio</span>
              </span>
            </NavLink>

            <NavLink
              to="/patients"
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
              onClick={closeSidebar}
            >
              <span className="nav-item-label">
                <Users size={18} aria-hidden="true" />
                <span>Pacientes</span>
              </span>
            </NavLink>

            <NavLink
              to="/appointments"
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
              onClick={closeSidebar}
            >
              <span className="nav-item-label">
                <Calendar size={18} aria-hidden="true" />
                <span>Agenda de Citas</span>
              </span>
            </NavLink>

            <NavLink
              to="/templates"
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
              onClick={closeSidebar}
            >
              <span className="nav-item-label">
                <FileText size={18} aria-hidden="true" />
                <span>Plantillas</span>
              </span>
            </NavLink>

            <NavLink
              to="/integrations"
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
              onClick={closeSidebar}
            >
              <span className="nav-item-label">
                <BellRing size={18} aria-hidden="true" />
                <span>Automatizaciones</span>
              </span>
            </NavLink>

            <NavLink
              to="/clinic-profile"
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
              onClick={closeSidebar}
            >
              <span className="nav-item-label">
                <Building2 size={18} aria-hidden="true" />
                <span>Mi Consultorio</span>
              </span>
            </NavLink>
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="theme-controls-card">
            <div className="theme-row">
              <span className="theme-label">Apariencia</span>
              <button
                type="button"
                className="theme-toggle-btn"
                onClick={toggleTheme}
                aria-label={
                  theme === 'light'
                    ? 'Cambiar a modo oscuro'
                    : 'Cambiar a modo claro'
                }
              >
                {theme === 'light' ? (
                  <>
                    <Moon size={14} aria-hidden="true" />
                    <span>Oscuro</span>
                  </>
                ) : (
                  <>
                    <Sun size={14} aria-hidden="true" />
                    <span>Claro</span>
                  </>
                )}
              </button>
            </div>

            <div className="theme-row">
              <span className="theme-label">Paleta</span>
              <div className="accent-swatches" role="group" aria-label="Color de acento">
                {accentOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`accent-swatch ${
                      accent === option.id ? 'is-selected' : ''
                    }`}
                    style={{ backgroundColor: option.color }}
                    onClick={() => setAccent(option.id)}
                    title={option.label}
                    aria-label={`Paleta ${option.label}`}
                    aria-pressed={accent === option.id}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="doctor-card">
            <span className="doctor-card-name">{user?.full_name}</span>
            <span className="doctor-card-spec">
              {user?.specialty || 'Odontología General'}
            </span>
          </div>

          {!isStandalone && (canInstall || isIosSafari) && (
            <button
              type="button"
              className="btn-outline install-app-btn"
              onClick={handleInstallClick}
            >
              <Smartphone size={16} aria-hidden="true" />
              <span>Instalar app</span>
            </button>
          )}

          <button
            type="button"
            className="btn-outline logout-full-btn"
            onClick={logout}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <div className="app-content-wrapper">
        <DemoBanner />
        <header className="mobile-topbar">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={18} aria-hidden="true" />
            <span>Menú</span>
          </button>

          <span className="topbar-brand-mobile">
            <strong>OdontoSync</strong>
          </span>

          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            aria-label="Cambiar tema"
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </header>

        <main className="app-main">{children}</main>
      </div>

      {iosInstallModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-modal-title"
        >
          <div className="modal-card">
            <div className="modal-header">
              <h2 id="ios-install-modal-title">
                Instalar OdontoSync en tu pantalla de inicio
              </h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIosInstallModalOpen(false)}
                aria-label="Cerrar ventana"
              >
                <X size={18} />
              </button>
            </div>

            <div className="ios-install-body">
              <p className="page-subtitle">
                Agrega OdontoSync a tu iPhone o iPad para abrir tu consultorio a
                pantalla completa con un solo toque:
              </p>

              <ol className="ios-install-steps">
                <li>
                  <span className="ios-step-icon" aria-hidden="true">
                    <Share size={16} />
                  </span>
                  <span>
                    Toca el botón <strong>Compartir</strong> en la barra inferior
                    de Safari.
                  </span>
                </li>
                <li>
                  <span className="ios-step-icon" aria-hidden="true">
                    <PlusSquare size={16} />
                  </span>
                  <span>
                    Desliza las opciones y elige{' '}
                    <strong>Agregar a pantalla de inicio</strong>.
                  </span>
                </li>
              </ol>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => setIosInstallModalOpen(false)}
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
