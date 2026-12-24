import { useQuery } from '@tanstack/react-query'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { ticketsKeys } from '@/lib/query-keys'
import {
  fetchTicketMediaOptions,
  fetchTicketOptions,
  fetchTicketResolveContext,
} from '../api/tickets-api'
import type { TicketDetail } from '../schemas'
import { AssignmentResolveForm } from './ticket-assignment-form'

function requestedMediaTypeId(ticket: TicketDetail): string {
  return typeof ticket.requestData.mediaTypeId === 'string'
    ? ticket.requestData.mediaTypeId
    : ''
}

function firstQueryError(queries: Array<{ error: unknown }>) {
  return queries.map((query) => query.error).find(Boolean)
}

function isQueryLoading(queries: Array<{ isLoading: boolean }>) {
  return queries.some((query) => query.isLoading)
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
  const context = useQuery({
    queryKey: ticketsKeys.resolveContext(ticket.id),
    queryFn: () => fetchTicketResolveContext(ticket.id),
  })
  const error = firstQueryError([options, available, context])
  if (error) return <ErrorAlert error={error} />
  if (isQueryLoading([options, available, context])) {
    return <LoadingList rows={3} />
  }
  const data = options.data
  const media = available.data
  const person = context.data
  if (!data || !media) return null
  if (!person) {
    return (
      <ErrorAlert
        error={new Error('missing target')}
        fallback="La persona objetivo no está disponible."
      />
    )
  }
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
      person={person}
      onClose={onClose}
    />
  )
}
