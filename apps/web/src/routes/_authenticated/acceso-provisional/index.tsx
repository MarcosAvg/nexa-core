import { createFileRoute } from '@tanstack/react-router'

import { RequireAnyCapability } from '@/features/auth'
import {
  ProvisionalAccessPage,
  provisionalSearchSchema,
} from '@/features/provisional-access'

export const Route = createFileRoute('/_authenticated/acceso-provisional/')({
  validateSearch: (search) => provisionalSearchSchema.parse(search),
  component: AccesoProvisionalRoute,
})

function AccesoProvisionalRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <RequireAnyCapability
      capabilities={[
        'provisional_access.view',
        'provisional_access.register',
        'provisional_access.manage',
      ]}
    >
      <ProvisionalAccessPage
        query={search}
        onUpdate={(patch) => {
          void navigate({
            search: (prev) => ({ ...prev, ...patch }),
            replace: true,
          })
        }}
      />
    </RequireAnyCapability>
  )
}
