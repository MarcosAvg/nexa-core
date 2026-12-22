import { createFileRoute } from '@tanstack/react-router'

import { ModulePlaceholder } from '@/components/shared/module-placeholder'
import { RequireCapability } from '@/features/auth'

export const Route = createFileRoute('/_authenticated/auditoria/')({
  component: AuditoriaPage,
})

function AuditoriaPage() {
  return (
    <RequireCapability capability="audit.view">
      <ModulePlaceholder
        title="Auditoría"
        description="Historial inmutable de cambios y movimientos de la instancia."
      />
    </RequireCapability>
  )
}
