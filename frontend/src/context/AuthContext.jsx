import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authApi, errorMessage, tokenStore } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(tokenStore.get()))

  useEffect(() => {
    let active = true
    if (!tokenStore.get()) {
      setLoading(false)
      return undefined
    }
    authApi.me()
      .then((res) => { if (active) setUser(res.data.data) })
      .catch(() => { if (active) tokenStore.clear() })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const onUnauthorized = () => setUser(null)
    window.addEventListener('arunijone:unauthorized', onUnauthorized)
    return () => window.removeEventListener('arunijone:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (email, password, remember) => {
    const { data } = await authApi.login(email, password)
    tokenStore.set(data.data.token, remember)
    setUser(data.data.user)
    return data.data.user
  }, [])

  const logout = useCallback(async () => {
    try { await authApi.logout() } catch { /* local sign-out still applies */ }
    tokenStore.clear()
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, loading, login, logout, isAuthenticated: Boolean(user) }), [user, loading, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}

export { errorMessage }
