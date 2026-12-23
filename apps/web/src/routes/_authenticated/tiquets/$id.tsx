import { createFileRoute } from '@tanstack/react-router'

import { RequireCapability } from '@/features/auth'
import { TicketDetailPage } from '@/features/tickets'

export const Route = createFileRoute('/_authenticated/tiquets/$id')({
  component: TiquetDetailRoute,
})

function TiquetDetailRoute() {
  const { id } = Route.useParams()
  return (
    <RequireCapability capability="tickets.view">
      <TicketDetailPage id={id} />
    </RequireCapability>
  )
}
