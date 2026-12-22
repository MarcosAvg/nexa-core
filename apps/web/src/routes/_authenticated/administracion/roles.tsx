import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { RolesPage } from '@/features/authorization'

export const Route = createFileRoute('/_authenticated/administracion/roles')({
  component: RolesRoute,
})

function RolesRoute() {
  return (
    <RequireCapability capability="roles.view">
      <RolesPage />
    </RequireCapability>
  )
}
