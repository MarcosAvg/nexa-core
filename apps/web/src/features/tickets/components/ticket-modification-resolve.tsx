import { useQuery } from '@tanstack/react-query'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { ticketsKeys } from '@/lib/query-keys'
import { fetchTicketResolveContext } from '../api/tickets-api'
import { isAccessOnlyModification } from '../domain/modification-access'
import type { TicketDetail } from '../schemas'
import {
  TicketAccessResolve,
  ticketAccessRequest,
} from './ticket-access-resolve'
import { TicketModificationCompare } from './ticket-modification-compare'

export function TicketModificationResolve({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const person = useQuery({
    queryKey: ticketsKeys.resolveContext(ticket.id),
    queryFn: () => fetchTicketResolveContext(ticket.id),
  })
  if (person.error) return <ErrorAlert error={person.error} />
  if (person.data === undefined) return <LoadingList rows={4} />
  if (!person.data) {
    return (
      <ErrorAlert
        error={new Error('missing target')}
        fallback="La persona objetivo no está disponible."
      />
    )
  }
  if (
    ticketAccessRequest(ticket) &&
    isAccessOnlyModification(ticket.requestData)
  ) {
    return (
      <TicketAccessResolve
        ticket={ticket}
        person={person.data}
        onClose={onClose}
      />
    )
  }
  return (
    <TicketModificationCompare
      key={person.data.id}
      ticket={ticket}
      person={person.data}
      onClose={onClose}
    />
  )
}
