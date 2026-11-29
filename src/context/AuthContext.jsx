import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../services/api'

const AuthContext = createContext(null)

export const dashboardPath = (role) => ({ tenant: '/tenant', landlord: '/landlord', admin: '/admin' }[role] || '/')

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, profile: null })
  const navigate = useNavigate()

  const apply = useCallback(async (s) => {
    if (s?.profile?.status === 'suspended') {
      await api.signOut()
      setState({ loading: false, user: null, profile: null, suspended: true })
      return
    }
    setState({ loading: false, user: s?.user || null, profile: s?.profile || null })
  }, [])

  useEffect(() => {
    let alive = true
    api.getSession().then((s) => alive && apply(s)).catch(() => alive && setState({ loading: false, user: null, profile: null }))
    const unsub = api.onAuthStateChange((s, event) => {
      if (!alive) return
      if (event === 'PASSWORD_RECOVERY') navigate('/reset-password')
      if (event === 'INITIAL_SESSION') return
      apply(s)
    })
    return () => { alive = false; unsub?.() }
  }, [apply, navigate])

  const refreshProfile = useCallback(async () => apply(await api.getSession()), [apply])

  return (
    <AuthContext.Provider value={{ ...state, refreshProfile, signOut: api.signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
