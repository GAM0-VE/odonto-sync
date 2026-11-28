/**
 * Extrae un mensaje legible en español a partir de errores de Axios / FastAPI.
 */
export function extractApiError(error, fallbackMessage) {
  const detail = error?.response?.data?.detail

  if (typeof detail === 'string' && detail.trim()) {
    return detail
  }

  // FastAPI devuelve un arreglo de errores en validaciones 422
  if (Array.isArray(detail) && detail.length > 0) {
    const firstIssue = detail[0]
    if (typeof firstIssue?.msg === 'string') {
      return firstIssue.msg
    }
  }

  if (!error?.response) {
    return 'No se pudo conectar con el servidor. Intenta nuevamente en unos segundos.'
  }

  return fallbackMessage
}
