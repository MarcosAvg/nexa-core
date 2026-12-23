import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { ticketSearchSchema, TicketsPage } from '@/features/tickets'

export const Route = createFileRoute('/_authenticated/tiquets/')({
  validateSearch: (search) => ticketSearchSchema.parse(search),
  component: TiquetsRoute,
})

function TiquetsRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <RequireCapability capability="tickets.view">
      <TicketsPage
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
