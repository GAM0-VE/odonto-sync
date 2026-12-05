import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  buildLocalISODate,
  formatISODateToDisplay,
  getTodayLocalISO,
  parseLocalISODate,
} from '../utils/dateUtils'
import '../styles/custom-date-picker.css'

const WEEKDAY_LABELS = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa']

const MONTH_FULL_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

const MONTH_SHORT_NAMES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
]

const MIN_CALENDAR_YEAR = 1900
const MAX_CALENDAR_YEAR = 2100
const YEARS_PER_PAGE = 12

function getDaysInMonth(year, monthIndex0) {
  return new Date(year, monthIndex0 + 1, 0).getDate()
}

function getYearPageStart(year) {
  return Math.floor(year / YEARS_PER_PAGE) * YEARS_PER_PAGE
}

function isISOWithinRange(iso, minIso, maxIso) {
  if (!iso) return false
  if (minIso && iso < minIso) return false
  if (maxIso && iso > maxIso) return false
  return true
}

/**
 * Selector de fechas reutilizable con portal y navegación rápida (Días / Meses / Años),
 * diseñado para mantener la estética unificada de OdontoSync sin controles nativos.
 */
export function CustomDatePicker({
  id,
  name,
  value = '',
  onChange,
  placeholder = 'DD/MM/AAAA',
  disabled = false,
  required = false,
  minDate,
  maxDate,
  allowClear = true,
  showToday = true,
  className = '',
  ariaLabel,
}) {
  const generatedId = useId()
  const popoverId = `${id || generatedId}-calendar`

  const triggerRef = useRef(null)
  const popoverRef = useRef(null)

  const todayISO = getTodayLocalISO()
  const todayParts = parseLocalISODate(todayISO)
  const selectedParts = parseLocalISODate(value)
  const minParts = parseLocalISODate(minDate)
  const maxParts = parseLocalISODate(maxDate)

  const minIso = minParts
    ? buildLocalISODate(minParts.year, minParts.month, minParts.day)
    : ''
  const maxIso = maxParts
    ? buildLocalISODate(maxParts.year, maxParts.month, maxParts.day)
    : ''

  const [isOpen, setIsOpen] = useState(false)
  const [viewMode, setViewMode] = useState('days') // 'days' | 'months' | 'years'
  const [viewYear, setViewYear] = useState(
    () => selectedParts?.year || todayParts.year,
  )
  const [viewMonth, setViewMonth] = useState(
    () => (selectedParts?.month || todayParts.month) - 1,
  )
  const [yearPageStart, setYearPageStart] = useState(() =>
    getYearPageStart(selectedParts?.year || todayParts.year),
  )
  const [popoverStyle, setPopoverStyle] = useState({
    top: 0,
    bottom: 'auto',
    left: 8,
    width: 296,
    maxHeight: 360,
  })

  const computePopoverPosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return

    const rect = trigger.getBoundingClientRect()
    const viewportHeight = window.innerHeight
    const viewportWidth = window.innerWidth
    const gap = 6
    const edgeMargin = 8
    const estimatedHeight = 352
    const desiredWidth = Math.min(304, viewportWidth - edgeMargin * 2)

    const spaceBelow = viewportHeight - rect.bottom - gap - edgeMargin
    const spaceAbove = rect.top - gap - edgeMargin
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow
    const availableSpace = openUpward ? spaceAbove : spaceBelow

    const left = Math.max(
      edgeMargin,
      Math.min(rect.left, viewportWidth - desiredWidth - edgeMargin),
    )

    setPopoverStyle({
      top: openUpward ? 'auto' : `${rect.bottom + gap}px`,
      bottom: openUpward ? `${viewportHeight - rect.top + gap}px` : 'auto',
      left,
      width: desiredWidth,
      maxHeight: Math.max(220, availableSpace),
    })
  }, [])

  const closeCalendar = useCallback(() => {
    setIsOpen(false)
  }, [])

  const openCalendar = () => {
    if (disabled) return

    // Toma como referencia el valor seleccionado, o hoy ajustado al rango permitido
    let initialYear = todayParts.year
    let initialMonth0 = todayParts.month - 1

    if (selectedParts) {
      initialYear = selectedParts.year
      initialMonth0 = selectedParts.month - 1
    } else if (maxIso && todayISO > maxIso && maxParts) {
      initialYear = maxParts.year
      initialMonth0 = maxParts.month - 1
    } else if (minIso && todayISO < minIso && minParts) {
      initialYear = minParts.year
      initialMonth0 = minParts.month - 1
    }

    setViewMode('days')
    setViewYear(initialYear)
    setViewMonth(initialMonth0)
    setYearPageStart(getYearPageStart(initialYear))
    computePopoverPosition()
    setIsOpen(true)
  }

  // Cierra con clic fuera o Escape y actualiza posición al hacer scroll/resize
  useEffect(() => {
    if (!isOpen || disabled) return

    const handlePointerDown = (event) => {
      const target = event.target
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return
      }
      closeCalendar()
    }

    const handleKeyDownGlobal = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeCalendar()
        triggerRef.current?.focus()
      }
    }

    const handleScrollOrResize = () => {
      computePopoverPosition()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDownGlobal)
    window.addEventListener('resize', handleScrollOrResize)
    window.addEventListener('scroll', handleScrollOrResize, true)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDownGlobal)
      window.removeEventListener('resize', handleScrollOrResize)
      window.removeEventListener('scroll', handleScrollOrResize, true)
    }
  }, [isOpen, disabled, closeCalendar, computePopoverPosition])

  const normalizedValue = selectedParts
    ? buildLocalISODate(selectedParts.year, selectedParts.month, selectedParts.day)
    : ''
  const displayValue = formatISODateToDisplay(normalizedValue)

  const minAllowedYear = minParts ? minParts.year : MIN_CALENDAR_YEAR
  const maxAllowedYear = maxParts ? maxParts.year : MAX_CALENDAR_YEAR

  const isMonthDisabled = useCallback(
    (year, month0) => {
      if (year < minAllowedYear || year > maxAllowedYear) return true
      const firstIso = buildLocalISODate(year, month0 + 1, 1)
      const lastIso = buildLocalISODate(
        year,
        month0 + 1,
        getDaysInMonth(year, month0),
      )
      if (minIso && lastIso < minIso) return true
      if (maxIso && firstIso > maxIso) return true
      return false
    },
    [minAllowedYear, maxAllowedYear, minIso, maxIso],
  )

  // Cuadrícula fija de 42 días (6 semanas) para mantener altura estable en todos los meses
  const dayCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay()
    const totalDaysCurrent = getDaysInMonth(viewYear, viewMonth)

    const prevMonthYear = viewMonth === 0 ? viewYear - 1 : viewYear
    const prevMonth0 = viewMonth === 0 ? 11 : viewMonth - 1
    const totalDaysPrev = getDaysInMonth(prevMonthYear, prevMonth0)

    const nextMonthYear = viewMonth === 11 ? viewYear + 1 : viewYear
    const nextMonth0 = viewMonth === 11 ? 0 : viewMonth + 1

    const cells = []

    for (let i = firstWeekday - 1; i >= 0; i -= 1) {
      const day = totalDaysPrev - i
      const iso = buildLocalISODate(prevMonthYear, prevMonth0 + 1, day)
      cells.push({
        iso,
        day,
        isOutside: true,
        isDisabled: !isISOWithinRange(iso, minIso, maxIso),
      })
    }

    for (let day = 1; day <= totalDaysCurrent; day += 1) {
      const iso = buildLocalISODate(viewYear, viewMonth + 1, day)
      cells.push({
        iso,
        day,
        isOutside: false,
        isDisabled: !isISOWithinRange(iso, minIso, maxIso),
      })
    }

    const remaining = 42 - cells.length
    for (let day = 1; day <= remaining; day += 1) {
      const iso = buildLocalISODate(nextMonthYear, nextMonth0 + 1, day)
      cells.push({
        iso,
        day,
        isOutside: true,
        isDisabled: !isISOWithinRange(iso, minIso, maxIso),
      })
    }

    return cells
  }, [viewYear, viewMonth, minIso, maxIso])

  const yearCells = useMemo(() => {
    const list = []
    for (let i = 0; i < YEARS_PER_PAGE; i += 1) {
      list.push(yearPageStart + i)
    }
    return list
  }, [yearPageStart])

  const canGoPrev = useMemo(() => {
    if (viewMode === 'days') {
      const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear
      const prevMonth0 = viewMonth === 0 ? 11 : viewMonth - 1
      return !isMonthDisabled(prevYear, prevMonth0)
    }
    if (viewMode === 'months') {
      return viewYear > minAllowedYear
    }
    return yearPageStart > minAllowedYear
  }, [viewMode, viewYear, viewMonth, yearPageStart, minAllowedYear, isMonthDisabled])

  const canGoNext = useMemo(() => {
    if (viewMode === 'days') {
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear
      const nextMonth0 = viewMonth === 11 ? 0 : viewMonth + 1
      return !isMonthDisabled(nextYear, nextMonth0)
    }
    if (viewMode === 'months') {
      return viewYear < maxAllowedYear
    }
    return yearPageStart + YEARS_PER_PAGE - 1 < maxAllowedYear
  }, [viewMode, viewYear, viewMonth, yearPageStart, maxAllowedYear, isMonthDisabled])

  const handlePrevNav = () => {
    if (!canGoPrev) return
    if (viewMode === 'days') {
      if (viewMonth === 0) {
        setViewYear((y) => y - 1)
        setViewMonth(11)
      } else {
        setViewMonth((m) => m - 1)
      }
      return
    }
    if (viewMode === 'months') {
      setViewYear((y) => y - 1)
      return
    }
    setYearPageStart((start) => start - YEARS_PER_PAGE)
  }

  const handleNextNav = () => {
    if (!canGoNext) return
    if (viewMode === 'days') {
      if (viewMonth === 11) {
        setViewYear((y) => y + 1)
        setViewMonth(0)
      } else {
        setViewMonth((m) => m + 1)
      }
      return
    }
    if (viewMode === 'months') {
      setViewYear((y) => y + 1)
      return
    }
    setYearPageStart((start) => start + YEARS_PER_PAGE)
  }

  const handleCycleViewMode = () => {
    if (viewMode === 'days') {
      setViewMode('months')
    } else if (viewMode === 'months') {
      setYearPageStart(getYearPageStart(viewYear))
      setViewMode('years')
    } else {
      setViewMode('days')
    }
  }

  const handleSelectDay = (iso) => {
    onChange?.(iso)
    closeCalendar()
    triggerRef.current?.focus()
  }

  const handleSelectMonth = (month0) => {
    setViewMonth(month0)
    setViewMode('days')
  }

  const handleSelectYear = (year) => {
    setViewYear(year)
    setViewMode('months')
  }

  const handleClear = () => {
    onChange?.('')
    closeCalendar()
    triggerRef.current?.focus()
  }

  const canSelectToday =
    showToday && isISOWithinRange(todayISO, minIso, maxIso)

  const handleSelectToday = () => {
    if (!canSelectToday) return
    setViewYear(todayParts.year)
    setViewMonth(todayParts.month - 1)
    onChange?.(todayISO)
    closeCalendar()
    triggerRef.current?.focus()
  }

  const handleTriggerKeyDown = (event) => {
    if (disabled) return
    if (!isOpen && (event.key === 'ArrowDown' || event.key === ' ')) {
      event.preventDefault()
      openCalendar()
    }
  }

  const headerTitle =
    viewMode === 'days'
      ? `${MONTH_FULL_NAMES[viewMonth]} ${viewYear}`
      : viewMode === 'months'
        ? String(viewYear)
        : `${yearPageStart} – ${yearPageStart + YEARS_PER_PAGE - 1}`

  const headerNextViewLabel =
    viewMode === 'days'
      ? 'Cambiar a vista de meses'
      : viewMode === 'months'
        ? 'Cambiar a vista de años'
        : 'Volver a vista de días'

  return (
    <div className={`custom-date-wrapper ${className}`.trim()}>
      <button
        ref={triggerRef}
        id={id}
        name={name}
        type="button"
        className={`custom-date-trigger ${isOpen ? 'is-open' : ''}`}
        disabled={disabled}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-controls={isOpen ? popoverId : undefined}
        aria-required={required || undefined}
        aria-label={ariaLabel}
        onClick={() => (isOpen ? closeCalendar() : openCalendar())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span
          className={`custom-date-value ${!displayValue ? 'is-placeholder' : ''}`}
        >
          {displayValue || placeholder}
        </span>
        <Calendar size={16} className="custom-date-icon" aria-hidden="true" />
      </button>

      {isOpen &&
        !disabled &&
        createPortal(
          <div
            ref={popoverRef}
            id={popoverId}
            role="dialog"
            aria-label="Selector de fecha"
            className="custom-date-popover"
            style={{
              position: 'fixed',
              top: popoverStyle.top,
              bottom: popoverStyle.bottom,
              left: `${popoverStyle.left}px`,
              width: `${popoverStyle.width}px`,
              maxHeight: `${popoverStyle.maxHeight}px`,
            }}
          >
            <div className="custom-date-header">
              <button
                type="button"
                className="custom-date-nav-btn"
                onClick={handlePrevNav}
                disabled={!canGoPrev}
                aria-label={
                  viewMode === 'days'
                    ? 'Mes anterior'
                    : viewMode === 'months'
                      ? 'Año anterior'
                      : 'Bloque de años anterior'
                }
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="custom-date-period-btn"
                onClick={handleCycleViewMode}
                title={headerNextViewLabel}
                aria-label={`${headerTitle}. ${headerNextViewLabel}`}
              >
                {headerTitle}
              </button>

              <button
                type="button"
                className="custom-date-nav-btn"
                onClick={handleNextNav}
                disabled={!canGoNext}
                aria-label={
                  viewMode === 'days'
                    ? 'Mes siguiente'
                    : viewMode === 'months'
                      ? 'Año siguiente'
                      : 'Bloque de años siguiente'
                }
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>

            {viewMode === 'days' && (
              <>
                <div className="custom-date-weekdays" aria-hidden="true">
                  {WEEKDAY_LABELS.map((dayName) => (
                    <span key={dayName} className="custom-date-weekday">
                      {dayName}
                    </span>
                  ))}
                </div>

                <div className="custom-date-days-grid">
                  {dayCells.map((cell) => {
                    const isSelected = normalizedValue === cell.iso
                    const isToday = todayISO === cell.iso
                    const classes = [
                      'custom-date-day',
                      cell.isOutside ? 'is-outside' : '',
                      isToday ? 'is-today' : '',
                      isSelected ? 'is-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')

                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        className={classes}
                        disabled={cell.isDisabled}
                        aria-pressed={isSelected}
                        aria-label={formatISODateToDisplay(cell.iso)}
                        onClick={() => handleSelectDay(cell.iso)}
                      >
                        {cell.day}
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            {viewMode === 'months' && (
              <div className="custom-date-quick-grid">
                {MONTH_SHORT_NAMES.map((label, monthIndex0) => {
                  const isDisabled = isMonthDisabled(viewYear, monthIndex0)
                  const isCurrent =
                    todayParts.year === viewYear &&
                    todayParts.month - 1 === monthIndex0
                  const isSelected =
                    selectedParts?.year === viewYear &&
                    selectedParts?.month - 1 === monthIndex0

                  const classes = [
                    'custom-date-quick-cell',
                    isCurrent ? 'is-current' : '',
                    isSelected ? 'is-selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')

                  return (
                    <button
                      key={label}
                      type="button"
                      className={classes}
                      disabled={isDisabled}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectMonth(monthIndex0)}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            )}

            {viewMode === 'years' && (
              <div className="custom-date-quick-grid">
                {yearCells.map((year) => {
                  const isDisabled =
                    year < minAllowedYear || year > maxAllowedYear
                  const isCurrent = todayParts.year === year
                  const isSelected = selectedParts?.year === year

                  const classes = [
                    'custom-date-quick-cell',
                    isCurrent ? 'is-current' : '',
                    isSelected ? 'is-selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')

                  return (
                    <button
                      key={year}
                      type="button"
                      className={classes}
                      disabled={isDisabled}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectYear(year)}
                    >
                      {year}
                    </button>
                  )
                })}
              </div>
            )}

            {(allowClear || canSelectToday) && (
              <div className="custom-date-footer">
                <div className="custom-date-footer-actions">
                  {allowClear && (
                    <button
                      type="button"
                      className="custom-date-footer-btn"
                      onClick={handleClear}
                      disabled={!normalizedValue}
                    >
                      Limpiar
                    </button>
                  )}

                  {canSelectToday && (
                    <button
                      type="button"
                      className="custom-date-footer-btn is-accent"
                      onClick={handleSelectToday}
                    >
                      Hoy
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}
