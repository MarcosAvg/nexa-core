import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
import { resolveTicket } from '../api/tickets-api'
import { defaultOutcome } from '../domain/ticket-rules'
import type { TicketDetail } from '../schemas'

export function ticketAccessRequest(
  ticket: TicketDetail,
): PersonAccessPayload | null {
  const parsed = personAccessPayloadSchema.safeParse(ticket.requestData.access)
  return parsed.success ? parsed.data : null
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
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['personnel', 'access-options'],
    queryFn: fetchPersonAccessOptions,
  })
  const mutation = useMutation({
    mutationFn: (access: PersonAccessPayload) =>
      resolveTicket(ticket.id, {
        outcome: defaultOutcome(ticket.type),
        access,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tickets'] }),
        queryClient.invalidateQueries({ queryKey: ['personnel'] }),
        queryClient.invalidateQueries({ queryKey: ['media'] }),
      ])
      toast.success('Tiquet resuelto')
      onClose()
    },
  })
  if (query.error) return <ErrorAlert error={query.error} />
  if (query.isLoading) return <LoadingList rows={3} />
  if (!query.data) return null
  return (
    <PersonAccessForm
      options={query.data}
      person={person}
      initial={ticketAccessRequest(ticket) ?? undefined}
      pending={mutation.isPending}
      error={mutation.error}
      submitLabel="Resolver"
      pendingLabel="Resolviendo…"
      onCancel={onClose}
      onSubmit={(input) => mutation.mutate(input)}
    />
  )
}
