import { useContext } from 'react'
import { AuthContext } from '../features/auth/AuthContext'

/**
 * { session, user, loading, profile, profileStatus, firstName, refreshProfile, applyProfile }
 * See features/auth/AuthProvider.jsx.
 */
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
