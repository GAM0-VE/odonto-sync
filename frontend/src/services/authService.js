import api from './api'

/**
 * Inicia sesión enviando credenciales en formato x-www-form-urlencoded
 * requerido por OAuth2PasswordRequestForm en FastAPI.
 */
export async function loginUser(email, password) {
  const formData = new URLSearchParams({
    username: email.trim().toLowerCase(),
    password,
  })

  const { data } = await api.post('/api/v1/auth/login', formData, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  })

  return data
}

/**
 * Registra una nueva cuenta de odontólogo enviando JSON al backend.
 */
export async function registerUser(payload) {
  const { data } = await api.post('/api/v1/auth/register', payload)
  return data
}

/**
 * Obtiene el perfil del odontólogo autenticado usando el token Bearer actual.
 */
export async function getCurrentUser() {
  const { data } = await api.get('/api/v1/auth/me')
  return data
}
