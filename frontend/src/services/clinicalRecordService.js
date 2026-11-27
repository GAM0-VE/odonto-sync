import api from './api'

/**
 * Obtiene las evoluciones clínicas de un paciente ordenadas de más reciente a más antigua.
 */
export async function getPatientClinicalRecords(patientId) {
  const { data } = await api.get(`/api/v1/clinical-records/patient/${patientId}`)
  return data
}

/**
 * Registra una nueva evolución clínica.
 */
export async function createClinicalRecord(payload) {
  const { data } = await api.post('/api/v1/clinical-records/', payload)
  return data
}

/**
 * Actualiza parcialmente una evolución clínica existente.
 */
export async function updateClinicalRecord(id, payload) {
  const { data } = await api.patch(`/api/v1/clinical-records/${id}`, payload)
  return data
}

/**
 * Elimina una evolución clínica por su ID.
 */
export async function deleteClinicalRecord(id) {
  const { data } = await api.delete(`/api/v1/clinical-records/${id}`)
  return data
}

/**
 * Solicita el mensaje amable e hipervínculo wa.me generado por el backend.
 */
export async function getWhatsAppLink(id) {
  const { data } = await api.get(`/api/v1/clinical-records/${id}/whatsapp-link`)
  return data
}

/**
 * Descarga el PDF binario de indicaciones enviando el token Bearer mediante Axios
 * y liberando la URL temporal de memoria tras disparar la descarga.
 */
export async function downloadIndicationsPdf(id, filename) {
  const response = await api.get(`/api/v1/clinical-records/${id}/pdf`, {
    responseType: 'blob',
  })

  const blob = new Blob([response.data], { type: 'application/pdf' })
  const objectUrl = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename || `indicaciones_${id}.pdf`
  document.body.appendChild(link)
  link.click()
  link.remove()

  setTimeout(() => {
    URL.revokeObjectURL(objectUrl)
  }, 1000)
}
