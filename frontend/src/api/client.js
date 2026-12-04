import axios from 'axios'

const TOKEN_KEY = 'csi_token'

// The token lives in memory for fast access and in localStorage so a page refresh keeps you logged in.
let memoryToken = localStorage.getItem(TOKEN_KEY)
let onUnauthorized = null

export const tokenStore = {
  get: () => memoryToken,
  set(token) {
    memoryToken = token
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  },
}

// AuthContext registers its logout function here so the interceptor can call it.
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

const baseURL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

const api = axios.create({
  baseURL,
  timeout: 60000, // free Render instances can take ~50s to wake up
})

api.interceptors.request.use((config) => {
  if (memoryToken) config.headers.Authorization = `Bearer ${memoryToken}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Only a request that *had* a token means "session expired"; a failed login is also 401.
    if (error.response?.status === 401 && memoryToken && onUnauthorized) onUnauthorized()
    return Promise.reject(error)
  },
)

/** Turn any Axios error into one sentence that can be shown to the user. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) {
    if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.'
    return 'Cannot reach the server. If it was asleep (free hosting), wait 30 seconds and retry.'
  }
  const detail = error.response.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return detail.map((d) => d.msg).join('; ')
  return fallback
}

export default api
