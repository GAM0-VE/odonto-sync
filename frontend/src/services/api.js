import axios from 'axios'

// Clave única en localStorage para persistir el JWT del odontólogo
export const TOKEN_STORAGE_KEY = 'odontosync_token'

// Instancia centralizada de Axios apuntando al backend FastAPI
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
})

// Interceptor de request: adjunta automáticamente el token Bearer si existe sesión activa
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error),
)

export default api
