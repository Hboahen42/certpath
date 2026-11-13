import { createContext } from 'react'

// Value: see AuthProvider.jsx. null outside the provider (useAuth throws then).
export const AuthContext = createContext(null)
