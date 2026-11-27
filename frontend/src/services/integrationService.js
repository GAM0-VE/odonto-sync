import api from './api'

/**
 * Obtiene el estado de automatizaciones SMTP/APScheduler y la URL del feed .ics.
 */
export async function getIntegrationStatus() {
  const { data } = await api.get('/api/v1/integrations/status')
  return data
}

/**
 * Ejecuta manualmente una revisión de recordatorios pendientes en el backend.
 */
export async function runRemindersNow() {
  const { data } = await api.post('/api/v1/integrations/reminders/run-now')
  return data
}
