import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Stethoscope,
  User,
} from 'lucide-react'
import { DemoBanner } from '../components/DemoBanner'
import { useAuth } from '../hooks/useAuth'
import { extractApiError } from '../utils/errorMessages'
import '../styles/auth.css'

export function RegisterPage() {
  const navigate = useNavigate()
  const { isAuthenticated, loading, register } = useAuth()

  const [formValues, setFormValues] = useState({
    full_name: '',
    email: '',
    password: '',
    confirmPassword: '',
    specialty: '',
    clinic_name: '',
  })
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

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormValues((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    if (formValues.full_name.trim().length < 2) {
      setErrorMessage('El nombre completo debe tener al menos 2 caracteres.')
      return
    }

    if (formValues.password.length < 8) {
      setErrorMessage('La contraseña debe tener al menos 8 caracteres.')
      return
    }

    if (formValues.password !== formValues.confirmPassword) {
      setErrorMessage('Las contraseñas no coinciden.')
      return
    }

    setIsSubmitting(true)

    try {
      const payload = {
        full_name: formValues.full_name.trim(),
        email: formValues.email.trim().toLowerCase(),
        password: formValues.password,
        specialty: formValues.specialty.trim() || null,
        clinic_name: formValues.clinic_name.trim() || null,
      }

      // Registra al odontólogo e inicia sesión automáticamente
      await register(payload)
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudo completar el registro. Intenta nuevamente.',
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-layout">
      <DemoBanner variant="auth" />
      <section className="auth-card auth-card-wide" aria-labelledby="register-title">
        <header className="auth-header">
          <div className="brand-badge" aria-hidden="true">
            <Stethoscope size={24} />
          </div>
          <h1 id="register-title">Crear cuenta profesional</h1>
          <p className="auth-subtitle">
            Configura tu acceso principal en OdontoSync para administrar tu
            consultorio.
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
            <label htmlFor="reg-full-name">Nombre completo *</label>
            <div className="input-wrapper">
              <User size={18} className="input-icon" aria-hidden="true" />
              <input
                id="reg-full-name"
                name="full_name"
                type="text"
                autoComplete="name"
                placeholder="Dra. Sofía Martínez"
                value={formValues.full_name}
                onChange={handleChange}
                minLength={2}
                required
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="reg-email">Correo electrónico *</label>
            <div className="input-wrapper">
              <Mail size={18} className="input-icon" aria-hidden="true" />
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="doctor@clinica.com"
                value={formValues.email}
                onChange={handleChange}
                required
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="reg-specialty">Especialidad (opcional)</label>
              <div className="input-wrapper">
                <Stethoscope
                  size={18}
                  className="input-icon"
                  aria-hidden="true"
                />
                <input
                  id="reg-specialty"
                  name="specialty"
                  type="text"
                  placeholder="Ortodoncia / General"
                  value={formValues.specialty}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="reg-clinic">Consultorio (opcional)</label>
              <div className="input-wrapper">
                <Building2
                  size={18}
                  className="input-icon"
                  aria-hidden="true"
                />
                <input
                  id="reg-clinic"
                  name="clinic_name"
                  type="text"
                  placeholder="Clínica Dental Sonrisa"
                  value={formValues.clinic_name}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
              </div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="reg-password">Contraseña * (mín. 8)</label>
              <div className="input-wrapper">
                <Lock size={18} className="input-icon" aria-hidden="true" />
                <input
                  id="reg-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Mínimo 8 caracteres"
                  value={formValues.password}
                  onChange={handleChange}
                  minLength={8}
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

            <div className="form-group">
              <label htmlFor="reg-confirm-password">Confirmar contraseña *</label>
              <div className="input-wrapper">
                <Lock size={18} className="input-icon" aria-hidden="true" />
                <input
                  id="reg-confirm-password"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Repite tu contraseña"
                  value={formValues.confirmPassword}
                  onChange={handleChange}
                  minLength={8}
                  required
                  disabled={isSubmitting}
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creando cuenta...' : 'Registrarme y entrar'}
          </button>
        </form>

        <footer className="auth-footer">
          <p>
            ¿Ya tienes una cuenta? <Link to="/login">Iniciar sesión</Link>
          </p>
        </footer>
      </section>
    </main>
  )
}
