import { Navigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { useAuth } from '../hooks/auth-context'
import { LoadingScreen } from './loading-screen'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  if (status === 'loading') return <LoadingScreen />
  if (status === 'signed-out') return <Navigate to="/login" replace />
  return <>{children}</>
}
