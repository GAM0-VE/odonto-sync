// Cuadrantes FDI adulto en orden de vista frontal clínica
export const QUADRANT_Q1 = [18, 17, 16, 15, 14, 13, 12, 11]
export const QUADRANT_Q2 = [21, 22, 23, 24, 25, 26, 27, 28]
export const QUADRANT_Q4 = [48, 47, 46, 45, 44, 43, 42, 41]
export const QUADRANT_Q3 = [31, 32, 33, 34, 35, 36, 37, 38]

export const ALL_FDI_TEETH_ORDERED = [
  ...QUADRANT_Q1,
  ...QUADRANT_Q2,
  ...QUADRANT_Q4,
  ...QUADRANT_Q3,
]

export const SURFACE_KEYS = [
  'occlusal',
  'mesial',
  'distal',
  'vestibular',
  'lingual',
]

export const SURFACE_STATE_LABELS = {
  healthy: 'Sano',
  caries: 'Caries',
  restoration: 'Restauración / Resina',
}

const TOOTH_UNIT_NAMES = {
  1: 'Incisivo central',
  2: 'Incisivo lateral',
  3: 'Canino',
  4: 'Primer premolar',
  5: 'Segundo premolar',
  6: 'Primer molar',
  7: 'Segundo molar',
  8: 'Tercer molar',
}

const QUADRANT_REGION_NAMES = {
  1: 'superior derecho',
  2: 'superior izquierdo',
  3: 'inferior izquierdo',
  4: 'inferior derecho',
}

/**
 * Devuelve el mapeo geométrico real { top, bottom, left, right, center } y etiquetas
 * anatómicas en español para una pieza FDI adulta en vista frontal clínica.
 */
export function getSurfaceOrientation(toothNumber) {
  const num = Number(toothNumber)
  const quadrant = Math.floor(num / 10)
  const unit = num % 10

  const isUpper = quadrant === 1 || quadrant === 2
  const isPatientRight = quadrant === 1 || quadrant === 4
  const isAnterior = unit >= 1 && unit <= 3

  const top = isUpper ? 'vestibular' : 'lingual'
  const bottom = isUpper ? 'lingual' : 'vestibular'
  const right = isPatientRight ? 'mesial' : 'distal'
  const left = isPatientRight ? 'distal' : 'mesial'
  const center = 'occlusal'

  const surfaceLabels = {
    vestibular: 'Vestibular',
    lingual: isUpper ? 'Palatina' : 'Lingual',
    mesial: 'Mesial',
    distal: 'Distal',
    occlusal: isAnterior ? 'Incisal' : 'Oclusal',
  }

  return {
    top,
    bottom,
    left,
    right,
    center,
    surfaceLabels,
    slotLabels: {
      top: surfaceLabels[top],
      bottom: surfaceLabels[bottom],
      left: surfaceLabels[left],
      right: surfaceLabels[right],
      center: surfaceLabels[center],
    },
  }
}

/**
 * Devuelve el nombre clínico completo en español de la pieza FDI.
 */
export function getToothName(toothNumber) {
  const num = Number(toothNumber)
  const quadrant = Math.floor(num / 10)
  const unit = num % 10

  const unitName = TOOTH_UNIT_NAMES[unit]
  const regionName = QUADRANT_REGION_NAMES[quadrant]
  if (!unitName || !regionName) {
    return `Pieza ${num}`
  }
  return `${unitName} ${regionName}`
}

/**
 * Crea la representación base sana de una pieza dental FDI.
 */
export function createDefaultTooth(toothNumber) {
  return {
    tooth_number: Number(toothNumber),
    tooth_status: 'healthy',
    has_crown: false,
    has_endodontics: false,
    surfaces: {
      occlusal: 'healthy',
      mesial: 'healthy',
      distal: 'healthy',
      vestibular: 'healthy',
      lingual: 'healthy',
    },
    notes: null,
  }
}

/**
 * Indica si una pieza no presenta hallazgos ni notas clínicas.
 */
export function isToothCompletelyHealthy(tooth) {
  if (!tooth) return true
  const surfaces = tooth.surfaces || {}
  const allSurfacesHealthy = SURFACE_KEYS.every(
    (key) => (surfaces[key] || 'healthy') === 'healthy',
  )
  const hasNotes = Boolean(tooth.notes && tooth.notes.trim())
  return (
    tooth.tooth_status === 'healthy' &&
    !tooth.has_crown &&
    !tooth.has_endodontics &&
    allSurfacesHealthy &&
    !hasNotes
  )
}

/**
 * Formatea los hallazgos combinados de una pieza FDI para mostrarlos en pantalla.
 */
export function formatToothFindings(tooth) {
  if (!tooth) return 'Sano'
  if (tooth.tooth_status === 'missing') {
    return 'Ausente'
  }

  const { surfaceLabels } = getSurfaceOrientation(tooth.tooth_number)
  const parts = []

  if (tooth.tooth_status === 'extraction') {
    parts.push('Extracción indicada')
  }
  if (tooth.has_endodontics) {
    parts.push('Endodoncia')
  }
  if (tooth.has_crown) {
    parts.push('Corona')
  }

  const surfaces = tooth.surfaces || {}
  const orderedKeys = ['mesial', 'distal', 'vestibular', 'lingual', 'occlusal']
  const cariesNames = orderedKeys
    .filter((key) => surfaces[key] === 'caries')
    .map((key) => surfaceLabels[key])
  const restorationNames = orderedKeys
    .filter((key) => surfaces[key] === 'restoration')
    .map((key) => surfaceLabels[key])

  if (cariesNames.length > 0) {
    parts.push(`Caries (${cariesNames.join(', ')})`)
  }
  if (restorationNames.length > 0) {
    parts.push(`Restauración (${restorationNames.join(', ')})`)
  }

  if (parts.length === 0) {
    return tooth.notes && tooth.notes.trim()
      ? 'Sano (con observación)'
      : 'Sano'
  }

  return parts.join(' · ')
}
