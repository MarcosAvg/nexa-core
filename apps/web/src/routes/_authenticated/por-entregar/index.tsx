import { createFileRoute } from '@tanstack/react-router'

import { RequireAnyCapability, useAuth } from '@/features/auth'
import {
  PendingDeliveriesPage,
  deliverySearchSchema,
} from '@/features/deliveries'
import { mediaSearchSchema } from '@/features/media'
import { personnelSearchSchema } from '@/features/personnel'

const emptyMedia = mediaSearchSchema.parse({})
const emptyPersonnel = personnelSearchSchema.parse({})

export const Route = createFileRoute('/_authenticated/por-entregar/')({
  validateSearch: (search) => deliverySearchSchema.parse(search),
  component: PorEntregarPage,
})

function PorEntregarPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const { can } = useAuth()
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
        onOpenPerson={
          can('personnel.view')
            ? (personId) => {
                void navigate({
                  to: '/personal',
                  search: { ...emptyPersonnel, detailId: personId },
                })
              }
            : undefined
        }
        onOpenMedia={
          can('media.view')
            ? (mediaId) => {
                void navigate({
                  to: '/medios',
                  search: { ...emptyMedia, detailId: mediaId },
                })
              }
            : undefined
        }
      />
    </RequireAnyCapability>
  )
}
