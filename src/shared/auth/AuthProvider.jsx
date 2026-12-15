import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, refreshSession, setAccessToken, setSessionLostHandler } from '../api/client'
import { queryClient } from '../api/queryClient'
import { AuthContext } from './AuthContext'

/**
 * Holds the signed-in user. Nothing about the session is kept in
 * localStorage: after a page reload the session comes back from the
 * httpOnly cookie through /auth/refresh.
 */
export function AuthProvider({ children }) {
  const [session, setSessionState] = useState({ status: 'loading', user: null })

  const clear = useCallback(() => {
    setAccessToken(null)
    queryClient.clear()
    setSessionState({ status: 'anonymous', user: null })
  }, [])

  useEffect(() => {
    let active = true
    setSessionLostHandler(clear)
    refreshSession()
      .then((data) => active && setSessionState({ status: 'authenticated', user: data.user }))
      .catch(() => active && setSessionState({ status: 'anonymous', user: null }))
    return () => {
      active = false
    }
  }, [clear])

  /** Used after login and after a password change (the server sends a new token). */
  const setSession = useCallback(({ user, accessToken }) => {
    if (accessToken) setAccessToken(accessToken)
    setSessionState({ status: 'authenticated', user })
  }, [])

  const login = useCallback(
    async (identifier, password) => {
      const { data } = await api.post('/auth/login', { identifier, password })
      queryClient.clear()
      setSession(data)
      return data.user
    },
    [setSession],
  )

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      /* the local session is closed even when the server cannot be reached */
    }
    clear()
  }, [clear])

  const value = useMemo(() => ({ ...session, login, logout, setSession }), [session, login, logout, setSession])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
