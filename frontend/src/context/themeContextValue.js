import { createContext } from 'react'

// Contexto de preferencias visuales (tema claro/oscuro y paleta de acento)
export const ThemeContext = createContext(null)

export const ACCENT_OPTIONS = [
  { id: 'teal', label: 'Teal clínico', color: '#0f766e' },
  { id: 'blue', label: 'Azul médico', color: '#0369a1' },
  { id: 'indigo', label: 'Índigo', color: '#4338ca' },
  { id: 'emerald', label: 'Esmeralda', color: '#15803d' },
]
