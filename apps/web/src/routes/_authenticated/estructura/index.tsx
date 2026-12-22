import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { StructurePage } from '@/features/structure'

export const Route = createFileRoute('/_authenticated/estructura/')({
  component: EstructuraPage,
})

function EstructuraPage() {
  return (
    <RequireCapability capability="structure.view">
      <StructurePage />
    </RequireCapability>
  )
}
