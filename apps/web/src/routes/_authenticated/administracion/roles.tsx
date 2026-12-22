import { createFileRoute } from '@tanstack/react-router'

import { ModulePlaceholder } from '@/components/shared/module-placeholder'
import { RequireCapability } from '@/features/auth'

export const Route = createFileRoute('/_authenticated/administracion/roles')({
  component: RolesPage,
})

function RolesPage() {
  return (
    <RequireCapability capability="roles.view">
      <ModulePlaceholder
        title="Roles"
        description="Roles configurables compuestos por capacidades de la aplicación."
      />
    </RequireCapability>
  )
}
