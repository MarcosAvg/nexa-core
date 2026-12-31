import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import {
  fetchPersonAccessOptions,
  PersonAccessForm,
  personAccessPayloadSchema,
  type PersonAccessPayload,
  type Personnel,
} from '@/features/personnel'
import { personnelKeys } from '@/lib/query-keys'
import { resolveTicket } from '../api/tickets-api'
import type { TicketDetail } from '../schemas'
import { TicketAccessSummary } from './ticket-access-summary'

export function ticketAccessRequest(
  ticket: TicketDetail,
): PersonAccessPayload | null {
  const parsed = personAccessPayloadSchema.safeParse(ticket.requestData.access)
  return parsed.success ? parsed.data : null
}

function useAccessResolution(ticket: TicketDetail, onClose: () => void) {
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const query = useQuery({
    queryKey: personnelKeys.accessOptions,
    queryFn: fetchPersonAccessOptions,
  })
  const mutation = useMutation({
    mutationFn: (access: PersonAccessPayload) =>
      resolveTicket(ticket.id, {
        access,
        note: note.trim() || undefined,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['personnel'] }),
        queryClient.invalidateQueries({ queryKey: ['media'] }),
        queryClient.invalidateQueries({ queryKey: ['documents'] }),
      ])
      toast.success('Tiquet resuelto')
      onClose()
    },
  })
  return { query, mutation, note, setNote }
}

export function TicketAccessResolve({
  ticket,
  person,
  onClose,
}: {
  ticket: TicketDetail
  person: Personnel
  onClose: () => void
}) {
  const resolution = useAccessResolution(ticket, onClose)
  const { query, mutation } = resolution
  if (query.error) return <ErrorAlert error={query.error} />
  if (query.isLoading) return <LoadingList rows={3} />
  if (!query.data) return null
  const requested = ticketAccessRequest(ticket)
  return (
    <>
      {requested ? (
        <TicketAccessSummary
          ticket={ticket}
          person={person}
          options={query.data}
          loading={false}
        />
      ) : null}
      <PersonAccessForm
        options={query.data}
        person={person}
        initial={requested ?? undefined}
        pending={mutation.isPending}
        error={mutation.error}
        submitLabel="Resolver"
        pendingLabel="Resolviendo…"
        note={resolution.note}
        onNoteChange={resolution.setNote}
        onCancel={onClose}
        onSubmit={(input) => mutation.mutate(input)}
      />
    </>
  )
}
