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
  Stethoscope,
  Sun,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { DemoBanner } from './DemoBanner'
import '../styles/layout.css'

export function AppLayout({ children }) {
  const { user, logout } = useAuth()
  const { theme, accent, toggleTheme, setAccent, accentOptions } = useTheme()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const closeSidebar = () => setSidebarOpen(false)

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
    </div>
  )
}
