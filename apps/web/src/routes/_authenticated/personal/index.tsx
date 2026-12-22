import { createFileRoute } from '@tanstack/react-router'

import { ModulePlaceholder } from '@/components/shared/module-placeholder'
import { RequireCapability } from '@/features/auth'

export const Route = createFileRoute('/_authenticated/personal/')({
  component: PersonalPage,
})

function PersonalPage() {
  return (
    <RequireCapability capability="personnel.view">
      <ModulePlaceholder
        title="Personal"
        description="Inventario de personas, horarios, situación de acceso y estados administrativos."
      />
    </RequireCapability>
  )
}
