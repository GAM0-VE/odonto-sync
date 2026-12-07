import api from './api'

/**
 * Dispara la descarga segura de un archivo PDF binario en el navegador y libera su memoria temporal.
 */
export function triggerPdfDownload(data, filename) {
  const fileData = new Blob([data], { type: 'application/pdf' })
  const objectUrl = URL.createObjectURL(fileData)

  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename || 'documento.pdf'
  document.body.appendChild(link)
  link.click()
  link.remove()

  setTimeout(() => {
    URL.revokeObjectURL(objectUrl)
  }, 1000)
}

/**
 * Lista las recetas y consentimientos informados del paciente en orden descendente.
 */
export async function listPatientDocuments(patientId) {
  const { data } = await api.get(`/api/v1/patients/${patientId}/documents`)
  return data
}

/**
 * Crea y persiste una receta médica o consentimiento informado para el paciente.
 */
export async function createPatientDocument(patientId, payload) {
  const { data } = await api.post(`/api/v1/patients/${patientId}/documents`, payload)
  return data
}

/**
 * Elimina un documento clínico del paciente por su ID.
 */
export async function deletePatientDocument(patientId, docId) {
  const { data } = await api.delete(`/api/v1/patients/${patientId}/documents/${docId}`)
  return data
}

/**
 * Descarga el PDF generado de una receta o consentimiento informado.
 */
export async function downloadDocumentPdf(patientId, docId, fallbackFilename) {
  const response = await api.get(
    `/api/v1/patients/${patientId}/documents/${docId}/pdf`,
    { responseType: 'blob' },
  )
  triggerPdfDownload(response.data, fallbackFilename || `documento_${docId}.pdf`)
}

/**
 * Descarga el PDF completo de historia clínica (con o sin notas técnicas privadas).
 */
export async function downloadPatientHistoryPdf(
  patientId,
  includeTechnicalNotes = false,
  fallbackFilename,
) {
  const response = await api.get(`/api/v1/patients/${patientId}/history-pdf`, {
    params: { include_technical_notes: Boolean(includeTechnicalNotes) },
    responseType: 'blob',
  })
  triggerPdfDownload(
    response.data,
    fallbackFilename || `historia_clinica_${patientId}.pdf`,
  )
}
