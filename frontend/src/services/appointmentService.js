import api from './api'

/**
 * Obtiene el listado de citas del odontólogo filtrado por rango de fechas, estado o paciente.
 */
export async function getAppointments(params = {}) {
  const { data } = await api.get('/api/v1/appointments/', { params })
  return data
}

/**
 * Obtiene todas las citas de un paciente específico.
 */
export async function getPatientAppointments(patientId) {
  const { data } = await api.get(`/api/v1/appointments/patient/${patientId}`)
  return data
}

/**
 * Agenda una nueva cita odontológica.
 */
export async function createAppointment(payload) {
  const { data } = await api.post('/api/v1/appointments/', payload)
  return data
}

/**
 * Actualiza o reprograma una cita existente.
 */
export async function updateAppointment(id, payload) {
  const { data } = await api.patch(`/api/v1/appointments/${id}`, payload)
  return data
}

/**
 * Cambia rápidamente el estado de una cita.
 */
export async function updateAppointmentStatus(id, status) {
  const { data } = await api.patch(`/api/v1/appointments/${id}/status`, {
    status,
  })
  return data
}

/**
 * Elimina una cita desvinculando evoluciones clínicas asociadas.
 */
export async function deleteAppointment(id) {
  const { data } = await api.delete(`/api/v1/appointments/${id}`)
  return data
}

/**
 * Obtiene el mensaje recordatorio de cita y el enlace directo wa.me.
 */
export async function getAppointmentWhatsAppReminder(id) {
  const { data } = await api.get(`/api/v1/appointments/${id}/whatsapp-reminder`)
  return data
}
