import {
  SURFACE_STATE_LABELS,
  formatToothFindings,
  getSurfaceOrientation,
  getToothName,
} from '../../utils/odontogramUtils'

const ENDO_PATH = 'M50 8 L58.5 26 L53 26 L53 92 L47 92 L47 26 L41.5 26 Z'

const SURFACE_POLYGON_SLOTS = [
  { slot: 'top', points: '10,10 90,10 68,32 32,32' },
  { slot: 'right', points: '90,10 90,90 68,68 68,32' },
  { slot: 'bottom', points: '32,68 68,68 90,90 10,90' },
  { slot: 'left', points: '10,10 32,32 32,68 10,90' },
  { slot: 'center', points: '32,32 68,32 68,68 32,68' },
]

/**
 * Diagrama vectorial clásico de 5 caras para una pieza dental adulta FDI
 * con superposiciones combinables (corona, endodoncia, extracción y ausente).
 */
export function ToothSvg({
  tooth,
  size = 'sm',
  interactiveSurfaces = false,
  onSurfaceClick,
  onToothClick,
  disabled = false,
}) {
  const toothNumber = tooth.tooth_number
  const orientation = getSurfaceOrientation(toothNumber)
  const surfaces = tooth.surfaces || {}
  const isMissing = tooth.tooth_status === 'missing'
  const isExtraction = tooth.tooth_status === 'extraction'

  const handleWholeToothClick = () => {
    if (disabled || interactiveSurfaces || !onToothClick) return
    onToothClick(toothNumber)
  }

  const handleSurfaceKeyDown = (event, surfaceKey) => {
    if (disabled || !interactiveSurfaces || !onSurfaceClick) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      event.stopPropagation()
      onSurfaceClick(surfaceKey)
    }
  }

  const toothTitle = `${toothNumber} · ${getToothName(toothNumber)}: ${formatToothFindings(tooth)}`

  return (
    <svg
      viewBox="0 0 100 100"
      className={`tooth-svg tooth-svg-${size} ${isMissing ? 'is-missing' : ''} ${
        !interactiveSurfaces && onToothClick && !disabled ? 'is-clickable' : ''
      }`}
      role={!interactiveSurfaces && onToothClick ? 'button' : 'img'}
      tabIndex={!interactiveSurfaces && onToothClick && !disabled ? 0 : undefined}
      aria-label={toothTitle}
      onClick={handleWholeToothClick}
      onKeyDown={(event) => {
        if (disabled || interactiveSurfaces || !onToothClick) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onToothClick(toothNumber)
        }
      }}
    >
      {!interactiveSurfaces && <title>{toothTitle}</title>}

      {/* 5 caras anatómicas mapeadas dinámicamente según cuadrante FDI */}
      <g className={isMissing ? 'tooth-surfaces-faded' : undefined}>
        {SURFACE_POLYGON_SLOTS.map(({ slot, points }) => {
          const surfaceKey = orientation[slot]
          const state = isMissing ? 'healthy' : surfaces[surfaceKey] || 'healthy'
          const surfaceLabel = orientation.surfaceLabels[surfaceKey]
          const stateLabel = SURFACE_STATE_LABELS[state] || 'Sano'
          const tooltip = `${surfaceLabel}: ${stateLabel}`

          return (
            <polygon
              key={slot}
              points={points}
              className={`tooth-surface is-${state} ${
                interactiveSurfaces && !disabled ? 'is-interactive' : ''
              }`}
              role={interactiveSurfaces ? 'button' : undefined}
              tabIndex={interactiveSurfaces && !disabled ? 0 : undefined}
              aria-label={interactiveSurfaces ? tooltip : undefined}
              onClick={
                interactiveSurfaces && !disabled && onSurfaceClick
                  ? (event) => {
                      event.stopPropagation()
                      onSurfaceClick(surfaceKey)
                    }
                  : undefined
              }
              onKeyDown={(event) => handleSurfaceKeyDown(event, surfaceKey)}
            >
              <title>{tooltip}</title>
            </polygon>
          )
        })}
      </g>

      {/* Corona: aro azul perimetral combinable */}
      {!isMissing && tooth.has_crown && (
        <rect
          x="4.5"
          y="4.5"
          width="91"
          height="91"
          rx="14"
          className="tooth-overlay-crown"
          pointerEvents="none"
        />
      )}

      {/* Endodoncia: halo contrastante debajo y eje/triángulo azul extendido encima */}
      {!isMissing && tooth.has_endodontics && (
        <g className="tooth-overlay-endo-group" pointerEvents="none">
          <path d={ENDO_PATH} className="tooth-overlay-endo-halo" />
          <path d={ENDO_PATH} className="tooth-overlay-endo" />
        </g>
      )}

      {/* Extracción indicada: equis roja */}
      {isExtraction && (
        <g className="tooth-overlay-extraction" pointerEvents="none">
          <line x1="15" y1="15" x2="85" y2="85" />
          <line x1="85" y1="15" x2="15" y2="85" />
        </g>
      )}

      {/* Pieza ausente: equis neutra atenuada */}
      {isMissing && (
        <g className="tooth-overlay-missing" pointerEvents="none">
          <line x1="16" y1="16" x2="84" y2="84" />
          <line x1="84" y1="16" x2="16" y2="84" />
        </g>
      )}
    </svg>
  )
}
