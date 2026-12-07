import api, { API_BASE_URL } from './api'

/**
 * Obtiene el perfil clínico e identidad del consultorio del usuario actual.
 */
export async function getProfile() {
  const { data } = await api.get('/api/v1/profile/')
  return data
}

/**
 * Actualiza parcialmente los datos profesionales y de contacto del consultorio.
 */
export async function updateProfile(payload) {
  const { data } = await api.patch('/api/v1/profile/', payload)
  return data
}

/**
 * Sube o reemplaza el logotipo del consultorio en formato multipart.
 */
export async function uploadLogo(file) {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await api.post('/api/v1/profile/logo', formData)
  return data
}

/**
 * Elimina el logotipo actual del consultorio.
 */
export async function deleteLogo() {
  const { data } = await api.delete('/api/v1/profile/logo')
  return data
}

/**
 * Resuelve la URL del logo usando la misma base de api.js y un parámetro opcional anti-caché.
 */
export function resolveLogoUrl(logoUrl, cacheKey = null) {
  if (!logoUrl || typeof logoUrl !== 'string') return null

  const trimmed = logoUrl.trim()
  if (!trimmed) return null

  let resolved
  if (/^(https?:|data:|blob:)/i.test(trimmed)) {
    resolved = trimmed
  } else {
    const base = API_BASE_URL.replace(/\/+$/, '')
    const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
    resolved = `${base}${path}`
  }

  if (cacheKey === null || cacheKey === undefined || cacheKey === '') {
    return resolved
  }

  const separator = resolved.includes('?') ? '&' : '?'
  return `${resolved}${separator}v=${encodeURIComponent(String(cacheKey))}`
}
