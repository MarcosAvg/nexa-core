import { createFileRoute } from '@tanstack/react-router'

import { ModulePlaceholder } from '@/components/shared/module-placeholder'
import { RequireCapability } from '@/features/auth'

export const Route = createFileRoute('/_authenticated/administracion/usuarios')(
  {
    component: UsuariosPage,
  },
)

function UsuariosPage() {
  return (
    <RequireCapability capability="users.view">
      <ModulePlaceholder
        title="Usuarios"
        description="Cuentas, roles asignados y alcance por usuario."
      />
    </RequireCapability>
  )
}
