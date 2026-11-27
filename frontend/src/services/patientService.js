import api from './api'

/**
 * Obtiene el listado paginado y filtrado de pacientes.
 */
export async function getPatients(params = {}) {
  const { data } = await api.get('/api/v1/patients/', { params })
  return data
}

/**
 * Obtiene el detalle completo de un paciente junto con su anamnesis.
 */
export async function getPatientById(id) {
  const { data } = await api.get(`/api/v1/patients/${id}`)
  return data
}

/**
 * Crea un nuevo paciente y opcionalmente su anamnesis inicial.
 */
export async function createPatient(payload) {
  const { data } = await api.post('/api/v1/patients/', payload)
  return data
}

/**
 * Actualiza parcialmente los datos personales o el estado activo de un paciente.
 */
export async function updatePatient(id, payload) {
  const { data } = await api.patch(`/api/v1/patients/${id}`, payload)
  return data
}

/**
 * Desactiva lógicamente a un paciente (soft delete).
 */
export async function deactivatePatient(id) {
  const { data } = await api.delete(`/api/v1/patients/${id}`)
  return data
}

/**
 * Crea o actualiza la anamnesis médica 1 a 1 del paciente.
 */
export async function upsertAnamnesis(id, payload) {
  const { data } = await api.put(`/api/v1/patients/${id}/anamnesis`, payload)
  return data
}
