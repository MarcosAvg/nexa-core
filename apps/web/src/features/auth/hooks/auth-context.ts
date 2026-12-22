import { createContext, useContext } from 'react'

import type { AuthUser } from '../api/auth-api'
import type { Capability } from '../capabilities'
import type { LoginInput, SetupInput } from '../schemas'

type AuthStatus = 'loading' | 'signed-out' | 'signed-in'

export interface AuthContextValue {
  status: AuthStatus
  user: AuthUser | null
  can: (capability: Capability) => boolean
  signIn: (input: LoginInput) => Promise<void>
  completeSetup: (input: SetupInput) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return value
}
