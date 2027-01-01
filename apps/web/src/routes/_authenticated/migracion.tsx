import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { LegacyImportPage } from '@/features/legacy-import'

export const Route = createFileRoute('/_authenticated/migracion')({
  component: MigracionRoute,
})

function MigracionRoute() {
  return (
    <RequireCapability capability="legacy_import.manage">
      <LegacyImportPage />
    </RequireCapability>
  )
}
