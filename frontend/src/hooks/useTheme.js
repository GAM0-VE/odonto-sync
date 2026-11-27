import { useContext } from 'react'
import { ThemeContext } from '../context/themeContextValue'

/**
 * Hook para leer y modificar el tema (claro/oscuro) y la paleta de acento.
 */
export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme debe utilizarse dentro de un ThemeProvider')
  }
  return context
}
