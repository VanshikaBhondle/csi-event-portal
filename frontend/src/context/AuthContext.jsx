import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { setUnauthorizedHandler, tokenStore } from '../api/client'
import { authApi } from '../api/services'

const USER_KEY = 'csi_user'
const AuthContext = createContext(null)

function readCachedUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY))
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  // The cached user only drives the UI (navbar, routes); the API still checks the role on every request.
  const [user, setUser] = useState(() => (tokenStore.get() ? readCachedUser() : null))
  const [checking, setChecking] = useState(Boolean(tokenStore.get()))

  const saveUser = (u) => {
    setUser(u)
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u))
    else localStorage.removeItem(USER_KEY)
  }

  const logout = useCallback(() => {
    tokenStore.set(null)
    saveUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
  }, [logout])

  // On first load, confirm the stored token is still valid (a 401 triggers logout via the interceptor).
  useEffect(() => {
    if (!tokenStore.get()) return
    authApi
      .me()
      .then(saveUser)
      .catch(() => {})
      .finally(() => setChecking(false))
  }, [])

  const login = useCallback(async (email, password) => {
    const res = await authApi.login(email, password)
    tokenStore.set(res.access_token)
    saveUser(res.user)
    return res.user
  }, [])

  const register = useCallback(
    async ({ name, email, password }) => {
      await authApi.register({ name, email, password })
      return login(email, password)
    },
    [login],
  )

  const value = useMemo(
    () => ({ user, checking, login, register, logout, isAdmin: user?.role === 'admin' }),
    [user, checking, login, register, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
