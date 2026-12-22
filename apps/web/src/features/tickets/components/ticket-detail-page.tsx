import { useQuery } from '@tanstack/react-query'

import { ErrorAlert } from '@/components/shared/error-alert'
import { ticketsKeys } from '@/lib/query-keys'
import { fetchTicket } from '../api/tickets-api'
import { TicketAttachments } from './ticket-attachments'
import { TicketComments } from './ticket-comments'
import { TicketDetailHeader, TicketInfoCard } from './ticket-detail-sections'
import { TicketTransitionControls } from './ticket-transition-controls'

export function TicketDetailPage({ id }: { id: string }) {
  const ticket = useQuery({
    queryKey: ticketsKeys.detail(id),
    queryFn: () => fetchTicket(id),
  })
  if (ticket.error) return <ErrorAlert error={ticket.error} />
  if (!ticket.data) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Cargando tiquete…
      </p>
    )
  }
  const data = ticket.data
  return (
    <>
      <TicketDetailHeader
        ticket={data}
        actions={<TicketTransitionControls ticket={data} />}
      />
      <TicketInfoCard ticket={data} />
      <div className="grid gap-4 lg:grid-cols-2">
        <TicketComments ticket={data} />
        <TicketAttachments ticket={data} />
      </div>
    </>
  )
}
