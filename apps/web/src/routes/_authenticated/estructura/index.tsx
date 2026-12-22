import { createFileRoute } from '@tanstack/react-router'

import { ModulePlaceholder } from '@/components/shared/module-placeholder'
import { RequireCapability } from '@/features/auth'

export const Route = createFileRoute('/_authenticated/estructura/')({
  component: EstructuraPage,
})

function EstructuraPage() {
  return (
    <RequireCapability capability="structure.view">
      <ModulePlaceholder
        title="Estructura y catálogos"
        description="Edificios, pisos, áreas, accesos especiales, unidades organizacionales y tipos de medio."
      />
    </RequireCapability>
  )
}
