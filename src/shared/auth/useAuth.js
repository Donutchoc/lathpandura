import { useContext } from 'react'
import { AuthContext } from './AuthContext'

/** { status: 'loading' | 'authenticated' | 'anonymous', user, login, logout, setSession } */
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
