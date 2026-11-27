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

/**
 * Obtiene el enlace universal de Google Calendar para agregar una cita en un clic.
 */
export async function getAppointmentGoogleCalendarLink(id) {
  const { data } = await api.get(
    `/api/v1/appointments/${id}/google-calendar-link`,
  )
  return data
}

/**
 * Descarga el archivo iCalendar (.ics) de la cita y libera la URL temporal en memoria.
 */
export async function downloadAppointmentIcs(id, filename) {
  const response = await api.get(`/api/v1/appointments/${id}/ics`, {
    responseType: 'blob',
  })

  const blob = new Blob([response.data], {
    type: 'text/calendar;charset=utf-8',
  })
  const objectUrl = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename || `cita_${id}.ics`
  document.body.appendChild(link)
  link.click()
  link.remove()

  setTimeout(() => {
    URL.revokeObjectURL(objectUrl)
  }, 1000)
}

/**
 * Envía manualmente el correo de recordatorio con invitación .ics adjunta.
 */
export async function sendAppointmentReminderEmail(id) {
  const { data } = await api.post(
    `/api/v1/appointments/${id}/send-reminder-email`,
  )
  return data
}
