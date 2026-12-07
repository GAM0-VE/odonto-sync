import axios from 'axios'

// Clave única en localStorage para persistir el JWT del odontólogo
export const TOKEN_STORAGE_KEY = 'odontosync_token'

// En producción con Caddy se usa cadena vacía "" para peticiones relativas al mismo dominio;
// en desarrollo local (sin definir VITE_API_URL) apunta al backend en el puerto 8000.
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

const api = axios.create({
  baseURL: API_BASE_URL,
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
