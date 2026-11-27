import api from './api'

/**
 * Lista las plantillas de indicaciones del odontólogo autenticado.
 */
export async function getTemplates(params = {}) {
  const { data } = await api.get('/api/v1/templates/', { params })
  return data
}

/**
 * Crea una nueva plantilla rápida de indicaciones.
 */
export async function createTemplate(payload) {
  const { data } = await api.post('/api/v1/templates/', payload)
  return data
}

/**
 * Precarga las 5 plantillas odontológicas recomendadas para el usuario actual.
 */
export async function seedDefaultTemplates() {
  const { data } = await api.post('/api/v1/templates/seed-defaults')
  return data
}

/**
 * Actualiza parcialmente una plantilla existente.
 */
export async function updateTemplate(id, payload) {
  const { data } = await api.patch(`/api/v1/templates/${id}`, payload)
  return data
}

/**
 * Elimina una plantilla de indicaciones por su ID.
 */
export async function deleteTemplate(id) {
  const { data } = await api.delete(`/api/v1/templates/${id}`)
  return data
}
