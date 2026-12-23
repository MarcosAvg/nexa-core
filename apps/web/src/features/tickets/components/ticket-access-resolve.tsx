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
import { resolveTicket } from '../api/tickets-api'
import { accessDiff } from '../domain/access-diff'
import { defaultOutcome } from '../domain/ticket-rules'
import type { TicketDetail } from '../schemas'

export function ticketAccessRequest(
  ticket: TicketDetail,
): PersonAccessPayload | null {
  const parsed = personAccessPayloadSchema.safeParse(ticket.requestData.access)
  return parsed.success ? parsed.data : null
}

function DiffList({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <p>
      <span className="font-medium">{label}:</span> {items.join(', ')}
    </p>
  )
}

function AccessRequestSummary({
  person,
  requested,
  options,
}: {
  person: Personnel
  requested: PersonAccessPayload
  options: Parameters<typeof accessDiff>[2]
}) {
  const diff = accessDiff(person, requested, options)
  const total =
    diff.addedFloors.length +
    diff.removedFloors.length +
    diff.addedSpecials.length +
    diff.removedSpecials.length
  return (
    <div className="rounded-lg border bg-muted/40 p-3 text-xs">
      {total === 0 ? (
        <p className="text-muted-foreground">
          La solicitud coincide con los accesos actuales.
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="font-medium">Cambios solicitados</p>
          <DiffList
            label="Agregar"
            items={[...diff.addedFloors, ...diff.addedSpecials]}
          />
          <DiffList
            label="Quitar"
            items={[...diff.removedFloors, ...diff.removedSpecials]}
          />
        </div>
      )}
    </div>
  )
}

function useAccessResolution(ticket: TicketDetail, onClose: () => void) {
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const query = useQuery({
    queryKey: ['personnel', 'access-options'],
    queryFn: fetchPersonAccessOptions,
  })
  const mutation = useMutation({
    mutationFn: (access: PersonAccessPayload) =>
      resolveTicket(ticket.id, {
        outcome: defaultOutcome(ticket.type),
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
        <AccessRequestSummary
          person={person}
          requested={requested}
          options={query.data}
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
