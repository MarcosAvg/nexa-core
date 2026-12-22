import type { ReactNode } from 'react'

import { AccessDenied } from '@/components/shared/access-denied'
import type { Capability } from '../capabilities'
import { useAuth } from '../hooks/auth-context'

export function RequireCapability({
  capability,
  children,
}: {
  capability: Capability
  children: ReactNode
}) {
  const { can } = useAuth()
  if (!can(capability)) return <AccessDenied />
  return <>{children}</>
}
