import { useQuery } from '@tanstack/react-query'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { ticketsKeys } from '@/lib/query-keys'
import { fetchTicketOptions } from '../api/tickets-api'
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
  const options = useQuery({
    queryKey: ticketsKeys.options,
    queryFn: fetchTicketOptions,
  })
  if (options.error) return <ErrorAlert error={options.error} />
  if (options.isLoading) return <LoadingList rows={3} />
  const data = options.data
  if (!data) return null
  const mediaTypeId = requestedMediaTypeId(ticket)
  const mediaType = data.mediaTypes.find((item) => item.id === mediaTypeId)
  if (!mediaType) {
    return (
      <ErrorAlert
        error={new Error('missing media type')}
        fallback="El tipo de medio solicitado no está disponible."
      />
    )
  }
  const availableMedia = data.media.filter(
    (item) => item.status === 'available' && item.mediaTypeId === mediaTypeId,
  )
  return (
    <AssignmentResolveForm
      key={`${ticket.id}-${mediaType.id}`}
      ticket={ticket}
      mediaType={mediaType}
      availableMedia={availableMedia}
      onClose={onClose}
    />
  )
}
