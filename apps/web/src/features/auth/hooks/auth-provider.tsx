import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, type ReactNode } from 'react'

import { authKeys } from '@/lib/query-keys'
import {
  fetchSession,
  setupAdmin,
  signIn as signInRequest,
  signOut as signOutRequest,
} from '../api/auth-api'
import { AuthContext, type AuthContextValue } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const session = useQuery({
    queryKey: authKeys.session,
    queryFn: fetchSession,
    retry: false,
    staleTime: 30_000,
  })

  useEffect(() => {
    const onUnauthorized = () => {
      queryClient.setQueryData(authKeys.session, null)
    }
    window.addEventListener('nexa:unauthorized', onUnauthorized)
    return () => window.removeEventListener('nexa:unauthorized', onUnauthorized)
  }, [queryClient])

  const value = useMemo<AuthContextValue>(() => {
    const user = session.data ?? null
    return {
      status: session.isLoading ? 'loading' : user ? 'signed-in' : 'signed-out',
      user,
      can: (capability) => user?.capabilities.includes(capability) ?? false,
      signIn: async (input) => {
        const signedIn = await signInRequest(input)
        queryClient.setQueryData(authKeys.session, signedIn)
      },
      completeSetup: async (input) => {
        const created = await setupAdmin(input)
        queryClient.setQueryData(authKeys.session, created)
        queryClient.setQueryData(authKeys.setupStatus, { required: false })
      },
      signOut: async () => {
        await signOutRequest()
        queryClient.removeQueries({
          predicate: (query) => query.queryKey[0] !== 'auth',
        })
        queryClient.setQueryData(authKeys.session, null)
      },
    }
  }, [queryClient, session.data, session.isLoading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
