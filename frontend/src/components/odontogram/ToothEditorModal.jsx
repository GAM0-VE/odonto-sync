import { useState } from 'react'
import { AlertCircle, RotateCcw, Save, X } from 'lucide-react'
import {
  formatToothFindings,
  getSurfaceOrientation,
  getToothName,
  isToothCompletelyHealthy,
} from '../../utils/odontogramUtils'
import { ToothSvg } from './ToothSvg'

const SURFACE_BRUSHES = [
  { id: 'caries', label: 'Caries', dotClass: 'is-caries' },
  { id: 'restoration', label: 'Resina / Restauración', dotClass: 'is-restoration' },
  { id: 'healthy', label: 'Sano / Borrar', dotClass: 'is-healthy' },
]

const TOOTH_STATUS_OPTIONS = [
  { id: 'healthy', label: 'En boca' },
  { id: 'extraction', label: 'Extracción indicada' },
  { id: 'missing', label: 'Ausente' },
]

/**
 * Modal de edición clínica detallada para una pieza dental FDI (5 caras + corona/endodoncia + notas).
 */
export function ToothEditorModal({
  tooth,
  onClose,
  onSave,
  onReset,
  saving = false,
  errorMessage = '',
}) {
  const [toothStatus, setToothStatus] = useState(tooth.tooth_status || 'healthy')
  const [hasCrown, setHasCrown] = useState(Boolean(tooth.has_crown))
  const [hasEndodontics, setHasEndodontics] = useState(
    Boolean(tooth.has_endodontics),
  )
  const [surfaces, setSurfaces] = useState(() => ({
    occlusal: tooth.surfaces?.occlusal || 'healthy',
    mesial: tooth.surfaces?.mesial || 'healthy',
    distal: tooth.surfaces?.distal || 'healthy',
    vestibular: tooth.surfaces?.vestibular || 'healthy',
    lingual: tooth.surfaces?.lingual || 'healthy',
  }))
  const [notes, setNotes] = useState(tooth.notes || '')
  const [surfaceBrush, setSurfaceBrush] = useState('caries')

  const orientation = getSurfaceOrientation(tooth.tooth_number)
  const isMissing = toothStatus === 'missing'

  const draftTooth = {
    tooth_number: tooth.tooth_number,
    tooth_status: toothStatus,
    has_crown: isMissing ? false : hasCrown,
    has_endodontics: isMissing ? false : hasEndodontics,
    surfaces: isMissing
      ? {
          occlusal: 'healthy',
          mesial: 'healthy',
          distal: 'healthy',
          vestibular: 'healthy',
          lingual: 'healthy',
        }
      : surfaces,
    notes: notes.trim() || null,
  }

  const showResetButton =
    !isToothCompletelyHealthy(tooth) || !isToothCompletelyHealthy(draftTooth)

  const handleSurfaceClick = (surfaceKey) => {
    if (saving) return

    // Si estaba ausente, al pintar una cara la reactiva automáticamente en boca
    if (isMissing) {
      setToothStatus('healthy')
    }

    setSurfaces((prev) => {
      const current = prev[surfaceKey] || 'healthy'
      const nextState = current === surfaceBrush ? 'healthy' : surfaceBrush
      return {
        ...prev,
        [surfaceKey]: nextState,
      }
    })
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    onSave(tooth.tooth_number, {
      tooth_status: toothStatus,
      has_crown: isMissing ? false : hasCrown,
      has_endodontics: isMissing ? false : hasEndodontics,
      surfaces: draftTooth.surfaces,
      notes: notes.trim() || null,
    })
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tooth-editor-title"
    >
      <div className="modal-card modal-card-lg">
        <div className="modal-header">
          <div>
            <h2 id="tooth-editor-title">
              Pieza {tooth.tooth_number} · {getToothName(tooth.tooth_number)}
            </h2>
            <span className="field-hint">{formatToothFindings(draftTooth)}</span>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Cerrar ventana"
            disabled={saving}
          >
            <X size={18} />
          </button>
        </div>

        {errorMessage && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="tooth-modal-layout">
            {/* Diagrama ampliado de 5 caras con etiquetas anatómicas */}
            <div className="tooth-modal-diagram-card">
              <div className="tooth-modal-brush-bar" role="group" aria-label="Pincel de caras">
                {SURFACE_BRUSHES.map((brush) => (
                  <button
                    key={brush.id}
                    type="button"
                    className={`odontogram-tool-pill ${
                      surfaceBrush === brush.id ? 'is-active' : ''
                    }`}
                    onClick={() => setSurfaceBrush(brush.id)}
                    disabled={saving}
                  >
                    <span className={`odontogram-dot ${brush.dotClass}`} />
                    <span>{brush.label}</span>
                  </button>
                ))}
              </div>

              <div className="tooth-orientation-stage">
                <span className="tooth-orientation-label is-top">
                  {orientation.slotLabels.top}
                </span>

                <div className="tooth-orientation-middle">
                  <span className="tooth-orientation-label is-side">
                    {orientation.slotLabels.left}
                  </span>

                  <ToothSvg
                    tooth={draftTooth}
                    size="lg"
                    interactiveSurfaces
                    onSurfaceClick={handleSurfaceClick}
                    disabled={saving}
                  />

                  <span className="tooth-orientation-label is-side">
                    {orientation.slotLabels.right}
                  </span>
                </div>

                <span className="tooth-orientation-label is-bottom">
                  {orientation.slotLabels.bottom}
                </span>

                <span className="field-hint">
                  Cara central: <strong>{orientation.slotLabels.center}</strong> · Haz clic en cada cara para marcar
                </span>
              </div>
            </div>

            {/* Controles clínicos de estado, tratamientos combinables y notas */}
            <div className="tooth-modal-controls">
              <div className="form-group">
                <span className="doc-selector-label">Estado de la pieza</span>
                <div className="segmented-control tooth-status-segmented" role="group" aria-label="Estado de la pieza">
                  {TOOTH_STATUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`segmented-btn ${
                        toothStatus === opt.id ? 'is-active' : ''
                      }`}
                      onClick={() => setToothStatus(opt.id)}
                      disabled={saving}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <span className="doc-selector-label">Tratamientos combinables</span>
                <div className="tooth-toggles-row">
                  <button
                    type="button"
                    className={`tooth-toggle-btn ${
                      !isMissing && hasCrown ? 'is-active' : ''
                    }`}
                    onClick={() => setHasCrown((prev) => !prev)}
                    disabled={saving || isMissing}
                    aria-pressed={!isMissing && hasCrown}
                  >
                    <span className="tooth-toggle-indicator is-crown" />
                    <span>Corona</span>
                  </button>

                  <button
                    type="button"
                    className={`tooth-toggle-btn ${
                      !isMissing && hasEndodontics ? 'is-active' : ''
                    }`}
                    onClick={() => setHasEndodontics((prev) => !prev)}
                    disabled={saving || isMissing}
                    aria-pressed={!isMissing && hasEndodontics}
                  >
                    <span className="tooth-toggle-indicator is-endo" />
                    <span>Endodoncia</span>
                  </button>
                </div>

                {isMissing && (
                  <span className="field-hint">
                    Al guardar como pieza ausente se limpiarán automáticamente corona,
                    endodoncia y superficies.
                  </span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="tooth-notes">Notas clínicas de la pieza</label>
                <textarea
                  id="tooth-notes"
                  rows={3}
                  className="field-input field-textarea"
                  placeholder="Ej. Sensibilidad al frío, corona desadaptada, restaurar por mesial..."
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  disabled={saving}
                />
              </div>
            </div>
          </div>

          <div className="modal-actions tooth-modal-footer">
            {showResetButton && (
              <button
                type="button"
                className="btn-icon-sm btn-icon-danger"
                onClick={() => onReset(tooth.tooth_number)}
                disabled={saving}
                style={{ marginRight: 'auto' }}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Restablecer a sano</span>
              </button>
            )}

            <button
              type="button"
              className="btn-outline"
              onClick={onClose}
              disabled={saving}
            >
              Cancelar
            </button>

            <button type="submit" className="btn-primary" disabled={saving}>
              <Save size={15} aria-hidden="true" />
              <span>{saving ? 'Guardando...' : 'Guardar pieza'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
