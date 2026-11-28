import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Stethoscope,
} from 'lucide-react'
import { DemoBanner } from '../components/DemoBanner'
import { useAuth } from '../hooks/useAuth'
import { extractApiError } from '../utils/errorMessages'
import '../styles/auth.css'

export function LoginPage() {
  const navigate = useNavigate()
  const { isAuthenticated, loading, login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  if (loading) {
    return (
      <div className="auth-loading-screen" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p>Verificando sesión clínica...</p>
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setIsSubmitting(true)

    try {
      await login(email, password)
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudo iniciar sesión. Verifica tus credenciales.',
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-layout">
      <DemoBanner variant="auth" />
      <section className="auth-card" aria-labelledby="login-title">
        <header className="auth-header">
          <div className="brand-badge" aria-hidden="true">
            <Stethoscope size={24} />
          </div>
          <h1 id="login-title">OdontoSync</h1>
          <p className="auth-subtitle">
            Ingresa a tu consulta odontológica para gestionar pacientes, citas e
            indicaciones clínicas.
          </p>
        </header>

        {errorMessage && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="login-email">Correo electrónico</label>
            <div className="input-wrapper">
              <Mail size={18} className="input-icon" aria-hidden="true" />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="doctor@odontosync.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Contraseña</label>
            <div className="input-wrapper">
              <Lock size={18} className="input-icon" aria-hidden="true" />
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Ingresa tu contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isSubmitting}
              />
              <button
                type="button"
                className="toggle-password-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword
                    ? 'Ocultar contraseña'
                    : 'Mostrar contraseña'
                }
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Iniciando sesión...' : 'Iniciar sesión'}
          </button>
        </form>

        <footer className="auth-footer">
          <p>
            ¿Aún no tienes cuenta?{' '}
            <Link to="/register">Registrar consultorio</Link>
          </p>
        </footer>
      </section>
    </main>
  )
}
