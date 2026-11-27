// Diccionario semántico fijo de estados de cita (independiente de la paleta de acento)
export const APPOINTMENT_STATUS_META = {
  scheduled: {
    value: 'scheduled',
    label: 'Programada',
    badgeClass: 'appt-badge-scheduled',
    borderClass: 'appt-border-scheduled',
  },
  confirmed: {
    value: 'confirmed',
    label: 'Confirmada',
    badgeClass: 'appt-badge-confirmed',
    borderClass: 'appt-border-confirmed',
  },
  completed: {
    value: 'completed',
    label: 'Completada',
    badgeClass: 'appt-badge-completed',
    borderClass: 'appt-border-completed',
  },
  cancelled: {
    value: 'cancelled',
    label: 'Cancelada',
    badgeClass: 'appt-badge-cancelled',
    borderClass: 'appt-border-cancelled',
  },
  no_show: {
    value: 'no_show',
    label: 'No asistió',
    badgeClass: 'appt-badge-no-show',
    borderClass: 'appt-border-no-show',
  },
}

export const APPOINTMENT_STATUS_OPTIONS = Object.values(APPOINTMENT_STATUS_META).map(
  (item) => ({
    value: item.value,
    label: item.label,
  }),
)

function pad2(num) {
  return String(num).padStart(2, '0')
}

/**
 * Parsea un string YYYY-MM-DDTHH:MM(:SS) o Date en hora local exacta sin conversión a UTC.
 */
export function parseLocalDateTime(value) {
  if (value instanceof Date) {
    return new Date(value.getTime())
  }
  if (typeof value !== 'string') {
    return new Date(NaN)
  }

  const dtMatch = value.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/,
  )
  if (dtMatch) {
    const [, y, m, d, hh = '00', mm = '00', ss = '00'] = dtMatch
    return new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss),
      0,
    )
  }

  return new Date(value)
}

/**
 * Formatea una fecha local como YYYY-MM-DD.
 */
export function formatLocalDate(date) {
  const d = parseLocalDateTime(date)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/**
 * Formatea la hora local como HH:MM.
 */
export function formatLocalTime(date) {
  const d = parseLocalDateTime(date)
  if (Number.isNaN(d.getTime())) return ''
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/**
 * Construye el string local exacto YYYY-MM-DDTHH:MM:00 requerido por el backend.
 */
export function formatLocalDateTimePayload(dateInput, timeInput = null) {
  if (typeof dateInput === 'string' && timeInput) {
    return `${dateInput}T${timeInput}:00`
  }

  const d = parseLocalDateTime(dateInput)
  if (Number.isNaN(d.getTime())) return ''
  return `${formatLocalDate(d)}T${formatLocalTime(d)}:00`
}

/**
 * Devuelve un rango horario legible (ej. "09:00 - 09:30").
 */
export function formatTimeRange(startTime, endTime) {
  return `${formatLocalTime(startTime)} - ${formatLocalTime(endTime)}`
}

/**
 * Suma minutos a una hora "HH:MM" devolviendo "HH:MM" (tope 23:59).
 */
export function addMinutesToTime(timeStr, minutesToAdd) {
  if (!timeStr || !timeStr.includes(':')) return ''
  const [h, m] = timeStr.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return ''

  const totalMinutes = Math.min(23 * 60 + 59, h * 60 + m + minutesToAdd)
  const nextH = Math.floor(totalMinutes / 60)
  const nextM = totalMinutes % 60
  return `${pad2(nextH)}:${pad2(nextM)}`
}

/**
 * Calcula los minutos entre dos horas "HH:MM" del mismo día.
 */
export function getMinutesBetweenTimes(startTimeStr, endTimeStr) {
  if (!startTimeStr || !endTimeStr) return null
  const [sh, sm] = startTimeStr.split(':').map(Number)
  const [eh, em] = endTimeStr.split(':').map(Number)
  if ([sh, sm, eh, em].some(Number.isNaN)) return null
  return eh * 60 + em - (sh * 60 + sm)
}

/**
 * Devuelve inicio y fin de un día en hora local y sus strings YYYY-MM-DDTHH:MM:SS.
 */
export function getDayBounds(date) {
  const base = parseLocalDateTime(date)
  const start = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate(),
    0,
    0,
    0,
    0,
  )
  const end = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate(),
    23,
    59,
    59,
    0,
  )
  const datePart = formatLocalDate(start)
  return {
    start,
    end,
    startStr: `${datePart}T00:00:00`,
    endStr: `${datePart}T23:59:59`,
  }
}

/**
 * Devuelve el rango semanal de Lunes a Domingo en hora local.
 */
export function getWeekBounds(date) {
  const base = parseLocalDateTime(date)
  const dayOfWeek = base.getDay() // 0 = Domingo, 1 = Lunes ... 6 = Sábado
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek

  const monday = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + diffToMonday,
    0,
    0,
    0,
    0,
  )

  const days = Array.from({ length: 7 }, (_, index) => {
    return new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + index,
      0,
      0,
      0,
      0,
    )
  })

  const sunday = days[6]
  const sundayEnd = new Date(
    sunday.getFullYear(),
    sunday.getMonth(),
    sunday.getDate(),
    23,
    59,
    59,
    0,
  )

  return {
    start: monday,
    end: sundayEnd,
    days,
    startStr: `${formatLocalDate(monday)}T00:00:00`,
    endStr: `${formatLocalDate(sundayEnd)}T23:59:59`,
  }
}

export function isSameDay(dateA, dateB) {
  const a = parseLocalDateTime(dateA)
  const b = parseLocalDateTime(dateB)
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function formatDayHeading(date) {
  const d = parseLocalDateTime(date)
  const formatted = d.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

export function formatWeekHeading(startDate, endDate) {
  const start = parseLocalDateTime(startDate)
  const end = parseLocalDateTime(endDate)

  if (
    start.getMonth() === end.getMonth() &&
    start.getFullYear() === end.getFullYear()
  ) {
    const monthYear = end.toLocaleDateString('es-ES', {
      month: 'long',
      year: 'numeric',
    })
    return `${start.getDate()} – ${end.getDate()} de ${monthYear}`
  }

  const startStr = start.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  })
  const endStr = end.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  return `${startStr} – ${endStr}`
}

export function formatShortDate(date) {
  const d = parseLocalDateTime(date)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}
