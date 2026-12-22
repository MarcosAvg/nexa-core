import { createFileRoute } from '@tanstack/react-router'

import { ModulePlaceholder } from '@/components/shared/module-placeholder'
import { RequireCapability } from '@/features/auth'

export const Route = createFileRoute('/_authenticated/medios/')({
  component: MediosPage,
})

function MediosPage() {
  return (
    <RequireCapability capability="media.view">
      <ModulePlaceholder
        title="Medios de acceso"
        description="Inventario, permisos por nodo, asignaciones y responsivas."
      />
    </RequireCapability>
  )
}
