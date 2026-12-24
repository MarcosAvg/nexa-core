import { useQuery } from '@tanstack/react-query'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { ticketsKeys } from '@/lib/query-keys'
import { fetchTicketMediaOptions, fetchTicketOptions } from '../api/tickets-api'
import type { TicketDetail } from '../schemas'
import { AssignmentResolveForm } from './ticket-assignment-form'

function requestedMediaTypeId(ticket: TicketDetail): string {
  return typeof ticket.requestData.mediaTypeId === 'string'
    ? ticket.requestData.mediaTypeId
    : ''
}

export function TicketAssignmentResolve({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const mediaTypeId = requestedMediaTypeId(ticket)
  const options = useQuery({
    queryKey: ticketsKeys.options,
    queryFn: fetchTicketOptions,
  })
  const available = useQuery({
    queryKey: ticketsKeys.mediaOptions(ticket.id, mediaTypeId),
    queryFn: () => fetchTicketMediaOptions(ticket.id, mediaTypeId),
    enabled: Boolean(mediaTypeId),
  })
  if (options.error) return <ErrorAlert error={options.error} />
  if (available.error) return <ErrorAlert error={available.error} />
  if (options.isLoading || available.isLoading) {
    return <LoadingList rows={3} />
  }
  const data = options.data
  const media = available.data
  if (!data || !media) return null
  const mediaType = data.mediaTypes.find((item) => item.id === mediaTypeId)
  if (!mediaType) {
    return (
      <ErrorAlert
        error={new Error('missing media type')}
        fallback="El tipo de medio solicitado no está disponible."
      />
    )
  }
  return (
    <AssignmentResolveForm
      key={`${ticket.id}-${mediaType.id}`}
      ticket={ticket}
      mediaType={mediaType}
      availableMedia={media.items}
      onClose={onClose}
    />
  )
}
