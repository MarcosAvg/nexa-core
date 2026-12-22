import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { TicketDetailPage } from '@/features/tickets'

export const Route = createFileRoute('/_authenticated/tiquetes/$id')({
  component: TiqueteDetailRoute,
})

function TiqueteDetailRoute() {
  const { id } = Route.useParams()
  return (
    <RequireCapability capability="tickets.view">
      <TicketDetailPage id={id} />
    </RequireCapability>
  )
}
