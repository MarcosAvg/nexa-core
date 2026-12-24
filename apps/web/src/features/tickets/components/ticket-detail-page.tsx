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
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
        <div className="flex min-w-0 flex-col gap-6">
          <TicketInfoCard ticket={data} />
          <TicketTypeSummary ticket={data} />
        </div>
        <aside
          aria-label="Historial y comentarios del tiquet"
          className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-20 lg:-mx-1 lg:max-h-[calc(100svh-6rem)] lg:overflow-y-auto lg:px-1 lg:overscroll-contain"
        >
          <TicketTimeline ticket={data} />
          <TicketComments ticket={data} />
        </aside>
      </div>
    </>
  )
}
