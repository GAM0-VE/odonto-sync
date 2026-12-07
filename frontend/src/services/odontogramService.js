import api from './api'

/**
 * Obtiene el odontograma adulto FDI del paciente junto con su resumen clínico.
 */
export async function getPatientOdontogram(patientId) {
  const { data } = await api.get(`/api/v1/patients/${patientId}/odontogram`)
  return data
}

/**
 * Crea o actualiza una pieza dental FDI y devuelve el odontograma completo sincronizado.
 */
export async function saveOdontogramTooth(patientId, toothNumber, payload) {
  const { data } = await api.put(
    `/api/v1/patients/${patientId}/odontogram/teeth/${toothNumber}`,
    payload,
  )
  return data
}

/**
 * Restablece una pieza dental FDI a estado sano eliminando su registro si existe.
 */
export async function resetOdontogramTooth(patientId, toothNumber) {
  const { data } = await api.delete(
    `/api/v1/patients/${patientId}/odontogram/teeth/${toothNumber}`,
  )
  return data
}
