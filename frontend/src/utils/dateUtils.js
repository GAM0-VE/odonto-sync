function pad2(value) {
  return String(value).padStart(2, '0')
}

/**
 * Parsea una cadena YYYY-MM-DD en componentes locales validados sin desfase UTC.
 */
export function parseLocalISODate(value) {
  if (typeof value !== 'string') return null
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const localDate = new Date(year, month - 1, day, 0, 0, 0, 0)
  if (
    localDate.getFullYear() !== year ||
    localDate.getMonth() !== month - 1 ||
    localDate.getDate() !== day
  ) {
    return null
  }

  return { year, month, day, date: localDate }
}

/**
 * Construye una cadena YYYY-MM-DD a partir de año, mes (1-12) y día locales.
 */
export function buildLocalISODate(year, month, day) {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`
}

/**
 * Devuelve la fecha local actual en formato YYYY-MM-DD.
 */
export function getTodayLocalISO() {
  const now = new Date()
  return buildLocalISODate(
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate(),
  )
}

/**
 * Convierte una fecha YYYY-MM-DD a formato visual DD/MM/AAAA sin alterar el día por UTC.
 */
export function formatISODateToDisplay(value) {
  const parsed = parseLocalISODate(value)
  if (!parsed) return ''
  return `${pad2(parsed.day)}/${pad2(parsed.month)}/${String(parsed.year).padStart(4, '0')}`
}

/**
 * Calcula la edad exacta en años a partir de una fecha YYYY-MM-DD (o Date)
 * evitando desfases de zona horaria UTC al parsear los componentes locales.
 */
export function calculateAge(birthDateInput) {
  if (!birthDateInput) return null

  let year
  let month
  let day

  if (birthDateInput instanceof Date) {
    if (Number.isNaN(birthDateInput.getTime())) return null
    year = birthDateInput.getFullYear()
    month = birthDateInput.getMonth() + 1
    day = birthDateInput.getDate()
  } else if (typeof birthDateInput === 'string') {
    const parsed = parseLocalISODate(birthDateInput)
    if (!parsed) return null
    year = parsed.year
    month = parsed.month
    day = parsed.day
  } else {
    return null
  }

  const today = new Date()
  let age = today.getFullYear() - year
  const currentMonth = today.getMonth() + 1
  if (
    currentMonth < month ||
    (currentMonth === month && today.getDate() < day)
  ) {
    age -= 1
  }

  return age >= 0 && age <= 130 ? age : null
}
