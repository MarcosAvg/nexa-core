import { createFileRoute } from '@tanstack/react-router'

import { ModulePlaceholder } from '@/components/shared/module-placeholder'
import { RequireCapability } from '@/features/auth'

export const Route = createFileRoute('/_authenticated/tiquetes/')({
  component: TiquetesPage,
})

function TiquetesPage() {
  return (
    <RequireCapability capability="tickets.view">
      <ModulePlaceholder
        title="Tiquetes"
        description="Solicitudes de alta, modificación, baja, bloqueo, falla y reposición."
      />
    </RequireCapability>
  )
}
