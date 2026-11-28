import { Info } from 'lucide-react'

/**
 * Aviso discreto visible únicamente cuando VITE_DEMO_MODE está activo ("true").
 */
export function DemoBanner({ variant = 'app' }) {
  if (import.meta.env.VITE_DEMO_MODE !== 'true') {
    return null
  }

  return (
    <div
      className={`demo-banner ${variant === 'auth' ? 'demo-banner-auth' : ''}`}
      role="note"
    >
      <Info size={15} aria-hidden="true" />
      <span>
        Entorno de demostración · Utiliza datos ficticios para probar el
        sistema; evita registrar información médica real.
      </span>
    </div>
  )
}
