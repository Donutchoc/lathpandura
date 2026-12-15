import axios from 'axios'

const BASE_URL = '/api/v1'

/**
 * The one HTTP client of the app.
 * - The access token lives only in memory (never in localStorage), so a
 *   script injected into the page cannot read it from storage.
 * - The refresh token is an httpOnly cookie that only the server can read.
 * - When a request fails with 401, the client asks for a new access token
 *   once and repeats the request.
 */
export const api = axios.create({ baseURL: BASE_URL, withCredentials: true, timeout: 30_000 })

let accessToken = null
let onSessionLost = () => {}

export const setAccessToken = (token) => {
  accessToken = token
}
export const setSessionLostHandler = (handler) => {
  onSessionLost = handler
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

let refreshing = null

/** Gets a new access token using the cookie. Parallel callers share one request. */
export function refreshSession() {
  refreshing ??= axios
    .post(`${BASE_URL}/auth/refresh`, null, { withCredentials: true, timeout: 30_000 })
    .then((res) => {
      accessToken = res.data.accessToken
      return res.data
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

api.interceptors.response.use(undefined, async (error) => {
  const { config, response } = error
  const isAuthCall = config?.url?.startsWith('/auth/')
  if (response?.status !== 401 || !config || config.retried || isAuthCall) throw error

  config.retried = true
  try {
    await refreshSession()
  } catch {
    accessToken = null
    onSessionLost()
    throw error
  }
  return api(config)
})
