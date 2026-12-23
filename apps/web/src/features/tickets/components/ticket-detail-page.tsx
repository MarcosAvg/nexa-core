import { useQuery } from '@tanstack/react-query'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { ticketsKeys } from '@/lib/query-keys'
import { fetchTicket } from '../api/tickets-api'
import { TicketComments } from './ticket-comments'
import { TicketDetailHeader, TicketInfoCard } from './ticket-detail-sections'
import { TicketMobileActionBar } from './ticket-mobile-actions'
import { TicketTimeline } from './ticket-timeline'
import { TicketTransitionControls } from './ticket-transition-controls'
import { TicketTypeSummary } from './ticket-type-summary'
import { TicketWarnings } from './ticket-warnings'

export function TicketDetailPage({ id }: { id: string }) {
  const ticket = useQuery({
    queryKey: ticketsKeys.detail(id),
    queryFn: () => fetchTicket(id),
  })
  if (ticket.error) return <ErrorAlert error={ticket.error} />
  if (!ticket.data) return <LoadingList rows={4} />
  const data = ticket.data
  return (
    <>
      <TicketDetailHeader
        ticket={data}
        actions={<TicketTransitionControls ticket={data} />}
      />
      <TicketMobileActionBar ticket={data} />
      <TicketWarnings warnings={data.warnings} />
      <TicketInfoCard ticket={data} />
      <TicketTypeSummary ticket={data} />
      <TicketTimeline ticket={data} />
      <TicketComments ticket={data} />
    </>
  )
}
