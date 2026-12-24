import { createFileRoute } from '@tanstack/react-router'

import { RequireAnyCapability, useAuth } from '@/features/auth'
import {
  PendingDeliveriesPage,
  deliverySearchSchema,
} from '@/features/deliveries'
import { useDetailPanel } from '@/lib/detail-panel'

export const Route = createFileRoute('/_authenticated/por-entregar/')({
  validateSearch: (search) => deliverySearchSchema.parse(search),
  component: PorEntregarPage,
})

function PorEntregarPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const { can } = useAuth()
  const { openPerson, openMedia } = useDetailPanel()
  return (
    <RequireAnyCapability
      capabilities={['personnel.view', 'media.view', 'tickets.view']}
    >
      <PendingDeliveriesPage
        query={search}
        onUpdate={(patch) => {
          void navigate({
            search: (prev) => ({ ...prev, ...patch }),
            replace: true,
          })
        }}
        onOpenPerson={can('personnel.view') ? openPerson : undefined}
        onOpenMedia={can('media.view') ? openMedia : undefined}
      />
    </RequireAnyCapability>
  )
}
