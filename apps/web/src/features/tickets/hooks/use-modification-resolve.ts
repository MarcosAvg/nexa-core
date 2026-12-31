import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import {
  buildingOptions,
  fetchPersonAccessOptions,
  floorsForBuilding,
  formValuesToPayload,
  personnelFormSchema,
  type PersonAccessPayload,
  type Personnel,
  type PersonnelFormValues,
} from '@/features/personnel'
import { personnelKeys } from '@/lib/query-keys'
import { resolveTicket } from '../api/tickets-api'
import { ticketAccessRequest } from '../components/ticket-access-resolve'
import {
  proposedPersonnelValues,
  type ModificationComparisonOptions,
} from '../domain/modification-comparison'
import type { TicketDetail } from '../schemas'

function useResolveMutation(ticket: TicketDetail, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      values: PersonnelFormValues
      access?: PersonAccessPayload
      note: string
    }) =>
      resolveTicket(ticket.id, {
        changes: formValuesToPayload(input.values, input.access),
        note: input.note.trim() || undefined,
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
}

export function useModificationResolve({
  ticket,
  person,
  options,
  onClose,
}: {
  ticket: TicketDetail
  person: Personnel
  options: ModificationComparisonOptions
  onClose: () => void
}) {
  const form = useForm<PersonnelFormValues>({
    resolver: zodResolver(personnelFormSchema),
    defaultValues: proposedPersonnelValues(person, ticket.requestData, options),
  })
  const [note, setNote] = useState('')
  const [access, setAccess] = useState<PersonAccessPayload | null>(() =>
    ticketAccessRequest(ticket),
  )
  const accessOptions = useQuery({
    queryKey: personnelKeys.accessOptions,
    queryFn: fetchPersonAccessOptions,
    enabled: access !== null,
  })
  const buildingId = useWatch({ control: form.control, name: 'buildingId' })
  const buildings = useMemo(
    () => buildingOptions(options.nodes),
    [options.nodes],
  )
  const floors = useMemo(
    () => floorsForBuilding(options.nodes, buildingId),
    [options.nodes, buildingId],
  )
  const mutation = useResolveMutation(ticket, onClose)
  const submit = form.handleSubmit((values) => {
    mutation.mutate({ values, access: access ?? undefined, note })
  })
  return {
    ...form,
    errors: form.formState.errors,
    buildings,
    floors,
    buildingId,
    access,
    setAccess,
    accessOptions,
    mutation,
    submit,
    note,
    setNote,
  }
}
