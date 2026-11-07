import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  getCurrentUser,
  loginUser as requestLogin,
  logoutUser as requestLogout,
  registerUser as requestRegister,
} from '../services/api.js'
import { AuthContext } from './auth.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(
    () => (localStorage.getItem('maildesk_token') ? 'checking' : 'signedOut'),
  )

  useEffect(() => {
    if (status !== 'checking') return

    let active = true
    getCurrentUser()
      .then((result) => {
        if (!active) return
        setUser(result.user)
        setStatus('authenticated')
      })
      .catch((error) => {
        if (!active) return
        setUser(null)
        if (error.status === 401) {
          localStorage.removeItem('maildesk_token')
          setStatus('signedOut')
        } else {
          setStatus('unavailable')
        }
      })

    return () => {
      active = false
    }
  }, [status])

  const login = useCallback(async (credentials) => {
    const result = await requestLogin(credentials)
    setUser(result.user)
    setStatus('authenticated')
    return result.user
  }, [])

  const register = useCallback(async (details) => {
    const result = await requestRegister(details)
    setUser(result.user)
    setStatus('authenticated')
    return result.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await requestLogout()
    } finally {
      setUser(null)
      setStatus('signedOut')
    }
  }, [])

  const invalidateSession = useCallback(() => {
    localStorage.removeItem('maildesk_token')
    setUser(null)
    setStatus('signedOut')
  }, [])
  const retrySession = useCallback(() => setStatus('checking'), [])

  const value = useMemo(
    () => ({
      user,
      status,
      login,
      register,
      logout,
      invalidateSession,
      retrySession,
    }),
    [user, status, login, register, logout, invalidateSession, retrySession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
