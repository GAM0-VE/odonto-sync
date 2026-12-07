import { useCallback, useEffect, useState } from 'react'
import { TOKEN_STORAGE_KEY } from '../services/api'
import {
  getCurrentUser,
  loginUser,
  registerUser,
} from '../services/authService'
import { AuthContext } from './authContextValue'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY),
  )
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)),
  )

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    setToken(null)
    setUser(null)
  }, [])

  // Al montar la app, valida si el token guardado sigue siendo válido en el backend
  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY)
    if (!storedToken) {
      return
    }

    let isMounted = true

    getCurrentUser()
      .then((profile) => {
        if (isMounted) {
          setUser(profile)
          setToken(storedToken)
        }
      })
      .catch(() => {
        // Si el token expiró o fue rechazado (ej. 401), limpiamos la sesión local
        if (isMounted) {
          clearSession()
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
  }, [clearSession])

  const login = useCallback(async (email, password) => {
    const tokenData = await loginUser(email, password)
    localStorage.setItem(TOKEN_STORAGE_KEY, tokenData.access_token)
    setToken(tokenData.access_token)

    const profile = await getCurrentUser()
    setUser(profile)
    return profile
  }, [])

  const register = useCallback(
    async (payload) => {
      await registerUser(payload)
      // Tras registrar exitosamente al doctor, iniciamos su sesión automáticamente
      return login(payload.email, payload.password)
    },
    [login],
  )

  const logout = useCallback(() => {
    clearSession()
  }, [clearSession])

  // Sincroniza al instante cambios de identidad del consultorio en toda la sesión
  const updateUser = useCallback((updatedProfile) => {
    if (!updatedProfile) return
    setUser((prev) => (prev ? { ...prev, ...updatedProfile } : updatedProfile))
  }, [])

  const value = {
    user,
    token,
    isAuthenticated: Boolean(user && token),
    loading,
    login,
    register,
    logout,
    updateUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
