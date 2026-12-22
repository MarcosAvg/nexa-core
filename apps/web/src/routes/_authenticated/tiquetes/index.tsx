import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { ticketSearchSchema, TicketsPage } from '@/features/tickets'

export const Route = createFileRoute('/_authenticated/tiquetes/')({
  validateSearch: (search) => ticketSearchSchema.parse(search),
  component: TiquetesRoute,
})

function TiquetesRoute() {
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
