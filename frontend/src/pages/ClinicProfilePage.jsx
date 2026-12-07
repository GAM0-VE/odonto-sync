import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  FileBadge,
  ImagePlus,
  Save,
  Trash2,
} from 'lucide-react'
import { CustomSelect } from '../components/CustomSelect'
import { useAuth } from '../hooks/useAuth'
import {
  deleteLogo,
  getProfile,
  resolveLogoUrl,
  updateProfile,
  uploadLogo,
} from '../services/profileService'
import { extractApiError } from '../utils/errorMessages'
import '../styles/clinic-profile.css'

const LICENSE_SUGGESTIONS = [
  'Reg. MPPS',
  'Cédula Prof.',
  'Colegiado N°',
  'Matrícula',
]

const CURRENCY_OPTIONS = [
  { value: '$', label: '$ — Dólar' },
  { value: 'Bs', label: 'Bs — Bolívar' },
  { value: 'COP', label: 'COP — Peso colombiano' },
  { value: 'MXN', label: 'MXN — Peso mexicano' },
  { value: 'S/', label: 'S/ — Sol peruano' },
  { value: '€', label: '€ — Euro' },
]

const ALLOWED_LOGO_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])
const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024

function formatDoctorPreviewName(fullName) {
  const cleaned = (fullName || '').trim()
  if (!cleaned) return 'Dr(a). Nombre del Profesional'
  const lowered = cleaned.toLowerCase()
  if (lowered.startsWith('dr.') || lowered.startsWith('dra.') || lowered.startsWith('dr ') || lowered.startsWith('dra ')) {
    return cleaned
  }
  return `Dr(a). ${cleaned}`
}

function mapProfileToForm(profile) {
  return {
    full_name: profile?.full_name || '',
    specialty: profile?.specialty || '',
    clinic_name: profile?.clinic_name || '',
    clinic_phone: profile?.clinic_phone || '',
    clinic_email: profile?.clinic_email || '',
    clinic_address: profile?.clinic_address || '',
    license_label: profile?.license_label || '',
    license_number: profile?.license_number || '',
    currency_symbol: profile?.currency_symbol || '$',
  }
}

export function ClinicProfilePage() {
  const { updateUser } = useAuth()
  const fileInputRef = useRef(null)

  const [formValues, setFormValues] = useState(() => mapProfileToForm(null))
  const [logoUrl, setLogoUrl] = useState(null)
  const [logoCacheKey, setLogoCacheKey] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [deletingLogo, setDeletingLogo] = useState(false)

  const [errorMessage, setErrorMessage] = useState('')
  const [feedbackMessage, setFeedbackMessage] = useState('')

  useEffect(() => {
    let isMounted = true

    getProfile()
      .then((profile) => {
        if (!isMounted) return
        setFormValues(mapProfileToForm(profile))
        setLogoUrl(profile.logo_url || null)
        setLogoCacheKey(String(Date.now()))
        updateUser(profile)
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(
            extractApiError(
              error,
              'No se pudo cargar la configuración del consultorio.',
            ),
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
  }, [updateUser])

  const handleFieldChange = (event) => {
    const { name, value } = event.target
    setFormValues((prev) => ({ ...prev, [name]: value }))
    setFeedbackMessage('')
  }

  const handleSaveProfile = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setFeedbackMessage('')

    const trimmedName = formValues.full_name.trim()
    if (trimmedName.length < 2) {
      setErrorMessage('El nombre del profesional debe tener al menos 2 caracteres.')
      return
    }

    setSaving(true)

    try {
      const payload = {
        full_name: trimmedName,
        specialty: formValues.specialty.trim() || null,
        clinic_name: formValues.clinic_name.trim() || null,
        clinic_phone: formValues.clinic_phone.trim() || null,
        clinic_email: formValues.clinic_email.trim() || null,
        clinic_address: formValues.clinic_address.trim() || null,
        license_label: formValues.license_label.trim() || null,
        license_number: formValues.license_number.trim() || null,
        currency_symbol: formValues.currency_symbol || '$',
      }

      const updated = await updateProfile(payload)
      setFormValues(mapProfileToForm(updated))
      setLogoUrl(updated.logo_url || null)
      updateUser(updated)
      setFeedbackMessage('Identidad del consultorio guardada correctamente.')
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          'No se pudieron guardar los cambios del consultorio.',
        ),
      )
    } finally {
      setSaving(false)
    }
  }

  const handleLogoFileChange = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setErrorMessage('')
    setFeedbackMessage('')

    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      setErrorMessage('Formato no válido. Selecciona una imagen PNG, JPG o WEBP.')
      return
    }

    if (file.size > MAX_LOGO_SIZE_BYTES) {
      setErrorMessage('El logotipo no puede superar los 2 MB.')
      return
    }

    setUploadingLogo(true)
    try {
      const updated = await uploadLogo(file)
      setLogoUrl(updated.logo_url || null)
      setLogoCacheKey(String(Date.now()))
      updateUser(updated)
      setFeedbackMessage('Logotipo actualizado correctamente.')
    } catch (error) {
      setErrorMessage(
        extractApiError(error, 'No se pudo subir el logotipo del consultorio.'),
      )
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleDeleteLogo = async () => {
    setErrorMessage('')
    setFeedbackMessage('')
    setDeletingLogo(true)

    try {
      const updated = await deleteLogo()
      setLogoUrl(null)
      setLogoCacheKey(String(Date.now()))
      updateUser(updated)
      setFeedbackMessage('Logotipo eliminado correctamente.')
    } catch (error) {
      setErrorMessage(
        extractApiError(error, 'No se pudo eliminar el logotipo actual.'),
      )
    } finally {
      setDeletingLogo(false)
    }
  }

  const resolvedPreviewLogo = resolveLogoUrl(logoUrl, logoCacheKey)
  const previewClinicName =
    formValues.clinic_name.trim() || 'Consultorio Odontológico'
  const previewDoctorLine = formValues.specialty.trim()
    ? `${formatDoctorPreviewName(formValues.full_name)}  |  ${formValues.specialty.trim()}`
    : formatDoctorPreviewName(formValues.full_name)
  const previewLicenseLine = formValues.license_number.trim()
    ? `${formValues.license_label.trim() || 'Registro Profesional'}: ${formValues.license_number.trim()}`
    : ''
  const previewContactLine = [
    formValues.clinic_phone.trim(),
    formValues.clinic_email.trim(),
    formValues.clinic_address.trim(),
  ]
    .filter(Boolean)
    .join('  ·  ')
  const previewFooterLeft =
    [formValues.clinic_phone.trim(), formValues.clinic_address.trim()]
      .filter(Boolean)
      .join(' · ') || 'Generado con OdontoSync'

  if (loading) {
    return (
      <section className="card-surface empty-state" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p>Cargando identidad del consultorio...</p>
      </section>
    )
  }

  const isLogoBusy = uploadingLogo || deletingLogo

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Mi Consultorio</h1>
          <p className="page-subtitle">
            Personaliza el logotipo, registro profesional y datos de contacto que
            aparecerán en tus documentos clínicos y correos.
          </p>
        </div>
      </header>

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

      <div className="clinic-profile-grid">
        {/* Columna izquierda: formulario de identidad del consultorio */}
        <section className="card-surface clinic-section-card">
          <div>
            <h2 className="clinic-section-heading">
              <ImagePlus size={18} aria-hidden="true" />
              <span>Logotipo del consultorio</span>
            </h2>
            <p className="field-hint" style={{ marginTop: '0.25rem', display: 'block' }}>
              Aparecerá en el encabezado de recetas, indicaciones, consentimientos e
              historias clínicas en PDF.
            </p>
          </div>

          <div className="clinic-logo-panel">
            <div className="clinic-logo-preview-box">
              {resolvedPreviewLogo ? (
                <img
                  src={resolvedPreviewLogo}
                  alt="Logotipo del consultorio"
                />
              ) : (
                <Building2 size={28} aria-hidden="true" />
              )}
            </div>

            <div className="clinic-logo-controls">
              <input
                ref={fileInputRef}
                id="clinic-logo-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="clinic-file-input-hidden"
                onChange={handleLogoFileChange}
                disabled={isLogoBusy}
              />

              <div className="clinic-logo-actions">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLogoBusy}
                >
                  <ImagePlus size={15} aria-hidden="true" />
                  <span>
                    {uploadingLogo
                      ? 'Subiendo...'
                      : resolvedPreviewLogo
                        ? 'Cambiar logotipo'
                        : 'Subir logotipo'}
                  </span>
                </button>

                {resolvedPreviewLogo && (
                  <button
                    type="button"
                    className="btn-icon-sm btn-icon-danger"
                    onClick={handleDeleteLogo}
                    disabled={isLogoBusy}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>{deletingLogo ? 'Eliminando...' : 'Eliminar'}</span>
                  </button>
                )}
              </div>

              <span className="field-hint">
                Formatos aceptados: PNG, JPG o WEBP. Peso máximo: 2 MB.
              </span>
            </div>
          </div>

          <hr className="clinic-divider" />

          <form className="auth-form" onSubmit={handleSaveProfile}>
            <h2 className="clinic-section-heading">
              <Building2 size={18} aria-hidden="true" />
              <span>Datos profesionales y contacto</span>
            </h2>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="profile-full-name">Nombre del profesional *</label>
                <input
                  id="profile-full-name"
                  name="full_name"
                  type="text"
                  className="field-input"
                  placeholder="Dra. Sofía Martínez"
                  value={formValues.full_name}
                  onChange={handleFieldChange}
                  required
                  disabled={saving}
                />
              </div>

              <div className="form-group">
                <label htmlFor="profile-specialty">Especialidad</label>
                <input
                  id="profile-specialty"
                  name="specialty"
                  type="text"
                  className="field-input"
                  placeholder="Odontología General / Ortodoncia"
                  value={formValues.specialty}
                  onChange={handleFieldChange}
                  disabled={saving}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="profile-clinic-name">Nombre del consultorio</label>
                <input
                  id="profile-clinic-name"
                  name="clinic_name"
                  type="text"
                  className="field-input"
                  placeholder="Clínica Dental Sonrisa Sana"
                  value={formValues.clinic_name}
                  onChange={handleFieldChange}
                  disabled={saving}
                />
              </div>

              <div className="form-group">
                <label htmlFor="profile-clinic-phone">Teléfono del consultorio</label>
                <input
                  id="profile-clinic-phone"
                  name="clinic_phone"
                  type="text"
                  className="field-input"
                  placeholder="+58 412 123 4567"
                  value={formValues.clinic_phone}
                  onChange={handleFieldChange}
                  disabled={saving}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="profile-clinic-email">Correo del consultorio</label>
              <input
                id="profile-clinic-email"
                name="clinic_email"
                type="email"
                className="field-input"
                placeholder="citas@tuconsultorio.com"
                value={formValues.clinic_email}
                onChange={handleFieldChange}
                disabled={saving}
              />
              <span className="field-hint">
                También se usará para recibir las respuestas cuando tus pacientes
                contesten recordatorios enviados por correo.
              </span>
            </div>

            <div className="form-group">
              <label htmlFor="profile-clinic-address">Dirección del consultorio</label>
              <input
                id="profile-clinic-address"
                name="clinic_address"
                type="text"
                className="field-input"
                placeholder="Av. Francisco de Miranda, Torre Salud, Piso 4"
                value={formValues.clinic_address}
                onChange={handleFieldChange}
                disabled={saving}
              />
            </div>

            <hr className="clinic-divider" />

            <h2 className="clinic-section-heading">
              <FileBadge size={18} aria-hidden="true" />
              <span>Registro profesional y moneda</span>
            </h2>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="profile-license-label">
                  Tipo de credencial / registro
                </label>
                <input
                  id="profile-license-label"
                  name="license_label"
                  type="text"
                  className="field-input"
                  placeholder="Ej. Reg. MPPS, Cédula Prof."
                  value={formValues.license_label}
                  onChange={handleFieldChange}
                  disabled={saving}
                />
                <div className="license-chips-row" role="group" aria-label="Sugerencias de registro">
                  {LICENSE_SUGGESTIONS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className={`license-chip ${
                        formValues.license_label.trim() === chip ? 'is-active' : ''
                      }`}
                      onClick={() => {
                        setFormValues((prev) => ({
                          ...prev,
                          license_label: chip,
                        }))
                        setFeedbackMessage('')
                      }}
                      disabled={saving}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="profile-license-number">Número de registro</label>
                <input
                  id="profile-license-number"
                  name="license_number"
                  type="text"
                  className="field-input"
                  placeholder="Ej. 12345"
                  value={formValues.license_number}
                  onChange={handleFieldChange}
                  disabled={saving}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="profile-currency">Moneda del consultorio</label>
              <CustomSelect
                id="profile-currency"
                value={formValues.currency_symbol}
                onChange={(nextCurrency) => {
                  setFormValues((prev) => ({
                    ...prev,
                    currency_symbol: nextCurrency,
                  }))
                  setFeedbackMessage('')
                }}
                disabled={saving}
                ariaLabel="Moneda del consultorio"
                options={CURRENCY_OPTIONS}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.35rem' }}>
              <button type="submit" className="btn-primary" disabled={saving}>
                <Save size={16} aria-hidden="true" />
                <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Columna derecha: vista previa en vivo del membrete PDF */}
        <aside className="letterhead-preview-wrapper" aria-label="Vista previa en vivo del membrete">
          <section className="card-surface letterhead-preview-card">
            <div style={{ marginBottom: '0.85rem' }}>
              <h2 className="clinic-section-heading">
                <Eye size={18} aria-hidden="true" />
                <span>Vista previa del membrete</span>
              </h2>
              <p className="field-hint" style={{ marginTop: '0.2rem', display: 'block' }}>
                Así se verá el encabezado en tus PDFs de indicaciones, recetas,
                consentimientos e historia clínica.
              </p>
            </div>

            <div className="letterhead-paper">
              <div className="letterhead-header">
                <div className="letterhead-logo-frame">
                  {resolvedPreviewLogo ? (
                    <img
                      src={resolvedPreviewLogo}
                      alt="Vista previa del logotipo"
                    />
                  ) : (
                    <Building2 size={24} aria-hidden="true" />
                  )}
                </div>

                <div className="letterhead-identity">
                  <h3 className="letterhead-clinic-name">{previewClinicName}</h3>
                  <p className="letterhead-doctor-line">{previewDoctorLine}</p>
                  {previewLicenseLine && (
                    <p className="letterhead-meta-line">{previewLicenseLine}</p>
                  )}
                  {previewContactLine && (
                    <p className="letterhead-meta-line">{previewContactLine}</p>
                  )}
                </div>
              </div>

              <div className="letterhead-doc-badge">
                Récipe / Indicaciones / Historia Clínica
              </div>

              <div className="letterhead-sample-box">
                <div className="letterhead-sample-row">
                  <span>
                    <strong>Paciente:</strong> María González
                  </span>
                  <span>
                    <strong>Doc.:</strong> V-18456789
                  </span>
                </div>
                <div className="letterhead-sample-row">
                  <span>
                    <strong>Fecha:</strong> 06/12/2026
                  </span>
                  <span>
                    <strong>Moneda:</strong> {formValues.currency_symbol || '$'}
                  </span>
                </div>
              </div>

              <div className="letterhead-sample-body" aria-hidden="true">
                <div className="letterhead-skeleton-title" />
                <div className="letterhead-skeleton-line" />
                <div className="letterhead-skeleton-line is-medium" />
                <div className="letterhead-skeleton-line is-short" />
              </div>

              <div className="letterhead-footer">
                <span>{previewFooterLeft}</span>
                <span>Página 1/1</span>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </>
  )
}
