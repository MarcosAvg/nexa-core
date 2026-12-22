import { createFileRoute } from '@tanstack/react-router'

import { AuditPage, auditSearchSchema } from '@/features/audit'
import { RequireCapability } from '@/features/auth'

export const Route = createFileRoute('/_authenticated/auditoria/')({
  validateSearch: (search) => auditSearchSchema.parse(search),
  component: AuditoriaRoute,
})

function AuditoriaRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <RequireCapability capability="audit.view">
      <AuditPage
        query={search}
        onUpdate={(patch) => {
          void navigate({
            search: (prev) => ({ ...prev, ...patch }),
            replace: true,
          })
        }}
      />
    </RequireCapability>
  )
}
