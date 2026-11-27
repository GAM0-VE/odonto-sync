import { useCallback, useEffect, useState } from 'react'
import { ACCENT_OPTIONS, ThemeContext } from './themeContextValue'

const THEME_STORAGE_KEY = 'odontosync_theme'
const ACCENT_STORAGE_KEY = 'odontosync_accent'

function getInitialTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY)
  return saved === 'dark' ? 'dark' : 'light'
}

function getInitialAccent() {
  const saved = localStorage.getItem(ACCENT_STORAGE_KEY)
  const validAccents = ACCENT_OPTIONS.map((item) => item.id)
  return validAccents.includes(saved) ? saved : 'teal'
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme)
  const [accent, setAccentState] = useState(getInitialAccent)

  // Sincroniza los atributos data-theme y data-accent en <html> para activar CSS
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.dataset.accent = accent
    localStorage.setItem(ACCENT_STORAGE_KEY, accent)
  }, [accent])

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'))
  }, [])

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme === 'dark' ? 'dark' : 'light')
  }, [])

  const setAccent = useCallback((nextAccent) => {
    const valid = ACCENT_OPTIONS.some((item) => item.id === nextAccent)
    if (valid) {
      setAccentState(nextAccent)
    }
  }, [])

  return (
    <ThemeContext.Provider
      value={{
        theme,
        accent,
        toggleTheme,
        setTheme,
        setAccent,
        accentOptions: ACCENT_OPTIONS,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}
