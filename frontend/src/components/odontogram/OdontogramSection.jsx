import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Eraser,
  MousePointerClick,
  Pencil,
  Sparkles,
} from 'lucide-react'
import {
  getPatientOdontogram,
  resetOdontogramTooth,
  saveOdontogramTooth,
} from '../../services/odontogramService'
import { extractApiError } from '../../utils/errorMessages'
import {
  ALL_FDI_TEETH_ORDERED,
  QUADRANT_Q1,
  QUADRANT_Q2,
  QUADRANT_Q3,
  QUADRANT_Q4,
  createDefaultTooth,
  formatToothFindings,
  getToothName,
} from '../../utils/odontogramUtils'
import { ToothEditorModal } from './ToothEditorModal'
import { ToothSvg } from './ToothSvg'
import '../../styles/odontogram.css'

const BRUSH_TOOLS = [
  { id: 'detail', label: 'Detalle (abrir pieza)', group: 'mode' },
  { id: 'caries', label: 'Caries', group: 'surface', dotClass: 'is-caries' },
  {
    id: 'restoration',
    label: 'Resina',
    group: 'surface',
    dotClass: 'is-restoration',
  },
  { id: 'crown', label: 'Corona', group: 'tooth', dotClass: 'is-crown' },
  {
    id: 'endodontics',
    label: 'Endodoncia',
    group: 'tooth',
    dotClass: 'is-endo',
  },
  {
    id: 'extraction',
    label: 'Extracción',
    group: 'tooth',
    dotClass: 'is-extraction',
  },
  { id: 'missing', label: 'Ausente', group: 'tooth', dotClass: 'is-missing' },
  { id: 'clear', label: 'Limpiar (sano)', group: 'tooth' },
]

function formatUpdatedTimestamp(isoString) {
  if (!isoString) return null
  const normalized = /Z|[+-]\d{2}:?\d{2}$/.test(isoString)
    ? isoString
    : `${isoString}Z`
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return null

  const datePart = date.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  const timePart = date.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${datePart} · ${timePart}`
}

function buildSavePayload(tooth) {
  return {
    tooth_status: tooth.tooth_status || 'healthy',
    has_crown: Boolean(tooth.has_crown),
    has_endodontics: Boolean(tooth.has_endodontics),
    surfaces: {
      occlusal: tooth.surfaces?.occlusal || 'healthy',
      mesial: tooth.surfaces?.mesial || 'healthy',
      distal: tooth.surfaces?.distal || 'healthy',
      vestibular: tooth.surfaces?.vestibular || 'healthy',
      lingual: tooth.surfaces?.lingual || 'healthy',
    },
    notes: tooth.notes || null,
  }
}

/**
 * Odontograma adulto interactivo FDI de 32 piezas (5 caras combinables + vista rápida).
 */
export function OdontogramSection({ patientId, onSummaryChange }) {
  const [odontogram, setOdontogram] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [activeTool, setActiveTool] = useState('detail')
  const [savingTeeth, setSavingTeeth] = useState({})
  const [editingToothNumber, setEditingToothNumber] = useState(null)
  const [modalSaving, setModalSaving] = useState(false)
  const [modalError, setModalError] = useState('')

  const applyOdontogramResponse = useCallback(
    (data) => {
      setOdontogram(data)
      onSummaryChange?.(data?.summary || null)
    },
    [onSummaryChange],
  )

  useEffect(() => {
    let isMounted = true

    getPatientOdontogram(patientId)
      .then((data) => {
        if (isMounted) {
          applyOdontogramResponse(data)
          setErrorMessage('')
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(
            extractApiError(error, 'No se pudo cargar el odontograma del paciente.'),
          )
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [patientId, applyOdontogramResponse])

  const teethByNumber = useMemo(() => {
    const map = {}
    for (const num of ALL_FDI_TEETH_ORDERED) {
      map[num] = createDefaultTooth(num)
    }
    if (Array.isArray(odontogram?.teeth)) {
      for (const item of odontogram.teeth) {
        map[item.tooth_number] = item
      }
    }
    return map
  }, [odontogram])

  const orderedFindings = useMemo(() => {
    if (!Array.isArray(odontogram?.teeth)) return []
    const orderMap = new Map(
      ALL_FDI_TEETH_ORDERED.map((num, index) => [num, index]),
    )
    return [...odontogram.teeth].sort(
      (a, b) =>
        (orderMap.get(a.tooth_number) ?? a.tooth_number) -
        (orderMap.get(b.tooth_number) ?? b.tooth_number),
    )
  }, [odontogram])

  const isSurfaceTool = activeTool === 'caries' || activeTool === 'restoration'

  const runToothMutation = async (toothNumber, apiPromise) => {
    setErrorMessage('')
    setSavingTeeth((prev) => ({ ...prev, [toothNumber]: true }))
    try {
      const updated = await apiPromise
      applyOdontogramResponse(updated)
    } catch (error) {
      setErrorMessage(
        extractApiError(
          error,
          `No se pudo actualizar la pieza ${toothNumber}.`,
        ),
      )
    } finally {
      setSavingTeeth((prev) => {
        const next = { ...prev }
        delete next[toothNumber]
        return next
      })
    }
  }

  const handleQuickSurfaceClick = (toothNumber, surfaceKey) => {
    if (savingTeeth[toothNumber] || !isSurfaceTool) return

    const current = teethByNumber[toothNumber] || createDefaultTooth(toothNumber)
    const base =
      current.tooth_status === 'missing'
        ? { ...createDefaultTooth(toothNumber), notes: current.notes || null }
        : current

    const prevState = base.surfaces?.[surfaceKey] || 'healthy'
    const nextSurfaceState = prevState === activeTool ? 'healthy' : activeTool

    const nextPayload = buildSavePayload({
      ...base,
      tooth_status: base.tooth_status === 'missing' ? 'healthy' : base.tooth_status,
      surfaces: {
        ...base.surfaces,
        [surfaceKey]: nextSurfaceState,
      },
    })

    runToothMutation(
      toothNumber,
      saveOdontogramTooth(patientId, toothNumber, nextPayload),
    )
  }

  const handleQuickToothClick = (toothNumber) => {
    if (activeTool === 'detail') {
      setModalError('')
      setEditingToothNumber(toothNumber)
      return
    }

    if (savingTeeth[toothNumber] || isSurfaceTool) return

    const current = teethByNumber[toothNumber] || createDefaultTooth(toothNumber)

    if (activeTool === 'clear') {
      runToothMutation(toothNumber, resetOdontogramTooth(patientId, toothNumber))
      return
    }

    let nextPayload
    if (activeTool === 'crown') {
      const wasMissing = current.tooth_status === 'missing'
      nextPayload = buildSavePayload({
        ...current,
        tooth_status: wasMissing ? 'healthy' : current.tooth_status,
        has_crown: wasMissing ? true : !current.has_crown,
      })
    } else if (activeTool === 'endodontics') {
      const wasMissing = current.tooth_status === 'missing'
      nextPayload = buildSavePayload({
        ...current,
        tooth_status: wasMissing ? 'healthy' : current.tooth_status,
        has_endodontics: wasMissing ? true : !current.has_endodontics,
      })
    } else if (activeTool === 'extraction') {
      nextPayload = buildSavePayload({
        ...current,
        tooth_status:
          current.tooth_status === 'extraction' ? 'healthy' : 'extraction',
      })
    } else if (activeTool === 'missing') {
      const nextMissing = current.tooth_status !== 'missing'
      nextPayload = buildSavePayload({
        ...current,
        tooth_status: nextMissing ? 'missing' : 'healthy',
      })
    }

    if (nextPayload) {
      runToothMutation(
        toothNumber,
        saveOdontogramTooth(patientId, toothNumber, nextPayload),
      )
    }
  }

  const handleModalSave = async (toothNumber, payload) => {
    setModalSaving(true)
    setModalError('')

    try {
      const updated = await saveOdontogramTooth(patientId, toothNumber, payload)
      applyOdontogramResponse(updated)
      setEditingToothNumber(null)
    } catch (error) {
      setModalError(
        extractApiError(error, 'No se pudo guardar la pieza dental.'),
      )
    } finally {
      setModalSaving(false)
    }
  }

  const handleModalReset = async (toothNumber) => {
    setModalSaving(true)
    setModalError('')

    try {
      const updated = await resetOdontogramTooth(patientId, toothNumber)
      applyOdontogramResponse(updated)
      setEditingToothNumber(null)
    } catch (error) {
      setModalError(
        extractApiError(error, 'No se pudo restablecer la pieza dental.'),
      )
    } finally {
      setModalSaving(false)
    }
  }

  const renderToothCell = (toothNumber, labelPosition) => {
    const tooth = teethByNumber[toothNumber] || createDefaultTooth(toothNumber)
    const isBusy = Boolean(savingTeeth[toothNumber])
    const hasNotes = Boolean(tooth.notes && tooth.notes.trim())

    const numberBadge = (
      <span className="odontogram-tooth-num-row">
        <span className="odontogram-tooth-num">{toothNumber}</span>
        {hasNotes && (
          <span
            className="odontogram-note-dot"
            title={`Nota: ${tooth.notes}`}
            aria-label="Tiene nota clínica"
          />
        )}
      </span>
    )

    return (
      <div
        key={toothNumber}
        className={`odontogram-tooth-cell ${isBusy ? 'is-saving' : ''}`}
      >
        <button
          type="button"
          className="odontogram-cell-edit-btn"
          onClick={() => {
            setModalError('')
            setEditingToothNumber(toothNumber)
          }}
          title={`Editar detalle de pieza ${toothNumber}`}
          aria-label={`Editar detalle de pieza ${toothNumber}`}
        >
          <Pencil size={11} aria-hidden="true" />
        </button>

        {labelPosition === 'top' && numberBadge}

        <div className="odontogram-svg-wrap">
          <ToothSvg
            tooth={tooth}
            size="sm"
            interactiveSurfaces={isSurfaceTool}
            onSurfaceClick={(surfaceKey) =>
              handleQuickSurfaceClick(toothNumber, surfaceKey)
            }
            onToothClick={handleQuickToothClick}
            disabled={isBusy}
          />
        </div>

        {labelPosition === 'bottom' && numberBadge}
      </div>
    )
  }

  if (loading) {
    return (
      <div className="empty-state" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p>Cargando odontograma del paciente...</p>
      </div>
    )
  }

  const summary = odontogram?.summary || {
    total_findings: 0,
    caries_teeth: 0,
    restoration_teeth: 0,
    missing_teeth: 0,
    extraction_teeth: 0,
    crown_teeth: 0,
    endodontics_teeth: 0,
  }
  const updatedText = formatUpdatedTimestamp(odontogram?.updated_at)

  return (
    <div className="odontogram-section">
      {/* Encabezado y barra de resumen clínico */}
      <div className="records-header">
        <div>
          <h3>Odontograma Adulto (FDI)</h3>
          <p className="page-subtitle">
            Marca caries o resinas por cara, o combina corona, endodoncia,
            extracción y ausencias en cada pieza.
          </p>
        </div>

        {updatedText && (
          <span className="updated-timestamp">
            Última actualización: {updatedText}
          </span>
        )}
      </div>

      {errorMessage && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="odontogram-summary-strip" aria-label="Resumen clínico del odontograma">
        <div className="odontogram-summary-chip">
          <span>Piezas con hallazgos</span>
          <strong>{summary.total_findings}</strong>
        </div>
        <div className="odontogram-summary-chip">
          <span>Caries</span>
          <strong className="is-caries">{summary.caries_teeth}</strong>
        </div>
        <div className="odontogram-summary-chip">
          <span>Restauraciones</span>
          <strong className="is-restoration">{summary.restoration_teeth}</strong>
        </div>
        <div className="odontogram-summary-chip">
          <span>Coronas</span>
          <strong className="is-restoration">{summary.crown_teeth}</strong>
        </div>
        <div className="odontogram-summary-chip">
          <span>Endodoncias</span>
          <strong className="is-restoration">{summary.endodontics_teeth}</strong>
        </div>
        <div className="odontogram-summary-chip">
          <span>Extracciones</span>
          <strong className="is-caries">{summary.extraction_teeth}</strong>
        </div>
        <div className="odontogram-summary-chip">
          <span>Ausentes</span>
          <strong>{summary.missing_teeth}</strong>
        </div>
      </div>

      {/* Barra de herramienta rápida (Pincel clínico) */}
      <div className="odontogram-toolbar">
        <div className="odontogram-toolbar-label">
          <MousePointerClick size={15} aria-hidden="true" />
          <span>Pincel clínico rápido:</span>
        </div>

        <div className="odontogram-tools-group" role="group" aria-label="Herramientas del odontograma">
          {BRUSH_TOOLS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              className={`odontogram-tool-pill ${
                activeTool === tool.id ? 'is-active' : ''
              }`}
              onClick={() => setActiveTool(tool.id)}
              aria-pressed={activeTool === tool.id}
            >
              {tool.id === 'clear' ? (
                <Eraser size={13} aria-hidden="true" />
              ) : tool.dotClass ? (
                <span className={`odontogram-dot ${tool.dotClass}`} />
              ) : (
                <Sparkles size={13} aria-hidden="true" />
              )}
              <span>{tool.label}</span>
            </button>
          ))}
        </div>

        <span className="field-hint">
          {activeTool === 'detail'
            ? 'Haz clic en cualquier pieza para editar sus 5 caras, tratamientos y notas.'
            : isSurfaceTool
              ? 'Haz clic directo sobre cualquiera de las 5 caras del diente para pintar o quitar.'
              : 'Haz clic sobre cualquier pieza para aplicar o quitar rápidamente este estado.'}
        </span>
      </div>

      {/* Cuadrícula FDI de las 4 arcadas con desplazamiento horizontal en móvil */}
      <div className="odontogram-arch-scroll">
        <div className="odontogram-chart">
          <div className="odontogram-side-labels">
            <span>Derecha del paciente</span>
            <span>Línea media</span>
            <span>Izquierda del paciente</span>
          </div>

          <div className="odontogram-arch-row">
            <div className="odontogram-quadrant" aria-label="Cuadrante superior derecho">
              {QUADRANT_Q1.map((num) => renderToothCell(num, 'top'))}
            </div>
            <div className="odontogram-midline" aria-hidden="true" />
            <div className="odontogram-quadrant" aria-label="Cuadrante superior izquierdo">
              {QUADRANT_Q2.map((num) => renderToothCell(num, 'top'))}
            </div>
          </div>

          <div className="odontogram-arch-divider">
            <span>Arcada Superior ↑</span>
            <span>Arcada Inferior ↓</span>
          </div>

          <div className="odontogram-arch-row">
            <div className="odontogram-quadrant" aria-label="Cuadrante inferior derecho">
              {QUADRANT_Q4.map((num) => renderToothCell(num, 'bottom'))}
            </div>
            <div className="odontogram-midline" aria-hidden="true" />
            <div className="odontogram-quadrant" aria-label="Cuadrante inferior izquierdo">
              {QUADRANT_Q3.map((num) => renderToothCell(num, 'bottom'))}
            </div>
          </div>
        </div>
      </div>

      {/* Leyenda visual compacta */}
      <div className="odontogram-legend" aria-label="Leyenda del odontograma">
        <span className="legend-item">
          <span className="odontogram-dot is-caries" />
          Caries
        </span>
        <span className="legend-item">
          <span className="odontogram-dot is-restoration" />
          Restauración / Resina
        </span>
        <span className="legend-item">
          <span className="odontogram-dot is-crown" />
          Corona (aro azul)
        </span>
        <span className="legend-item">
          <span className="odontogram-dot is-endo" />
          Endodoncia (eje azul)
        </span>
        <span className="legend-item">
          <span className="odontogram-dot is-extraction" />
          Extracción indicada (X roja)
        </span>
        <span className="legend-item">
          <span className="odontogram-dot is-missing" />
          Ausente (X gris)
        </span>
      </div>

      {/* Lista resumen de hallazgos debajo de la arcada */}
      <div className="odontogram-findings-section">
        <h4 className="odontogram-findings-title">
          Detalle de piezas con hallazgos ({orderedFindings.length})
        </h4>

        {orderedFindings.length === 0 ? (
          <div className="odontogram-empty-findings">
            <p>
              Sin hallazgos registrados. Haz clic en cualquier pieza de la arcada
              o activa un pincel clínico para comenzar el registro.
            </p>
          </div>
        ) : (
          <div className="odontogram-findings-list">
            {orderedFindings.map((tooth) => {
              const findingsText = formatToothFindings(tooth)
              return (
                <button
                  key={tooth.tooth_number}
                  type="button"
                  className="odontogram-finding-row"
                  onClick={() => {
                    setModalError('')
                    setEditingToothNumber(tooth.tooth_number)
                  }}
                >
                  <span className="badge badge-accent odontogram-finding-badge">
                    Pieza {tooth.tooth_number}
                  </span>

                  <div className="odontogram-finding-body">
                    <strong>{getToothName(tooth.tooth_number)}</strong>
                    <span>{findingsText}</span>
                    {tooth.notes && tooth.notes.trim() && (
                      <span className="odontogram-finding-note">
                        Nota: {tooth.notes}
                      </span>
                    )}
                  </div>

                  <span className="odontogram-finding-edit">Editar</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {editingToothNumber !== null && (
        <ToothEditorModal
          key={`tooth-edit-${editingToothNumber}`}
          tooth={
            teethByNumber[editingToothNumber] ||
            createDefaultTooth(editingToothNumber)
          }
          onClose={() => setEditingToothNumber(null)}
          onSave={handleModalSave}
          onReset={handleModalReset}
          saving={modalSaving}
          errorMessage={modalError}
        />
      )}
    </div>
  )
}
