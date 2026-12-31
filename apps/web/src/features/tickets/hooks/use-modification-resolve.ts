import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { useAuth } from '@/features/auth'
import {
  buildingOptions,
  emptyAccessPayload,
  fetchPersonAccessOptions,
  floorsForBuilding,
  formValuesToPayload,
  personnelFormSchema,
  type PersonAccessPayload,
  type Personnel,
  type PersonnelFormValues,
} from '@/features/personnel'
import { personnelKeys } from '@/lib/query-keys'
import { resolveTicket, type TicketMediaAssignment } from '../api/tickets-api'
import { ticketAccessRequest } from '../components/ticket-access-resolve'
import { missingRequiredMediaTypesForAccess } from '../domain/media-options'
import {
  proposedPersonnelValues,
  type ModificationComparisonOptions,
} from '../domain/modification-comparison'
import type { TicketDetail, TicketOptions } from '../schemas'
import { useCreationMediaAssignments } from './use-creation-media-assignments'

function useResolveMutation(ticket: TicketDetail, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      values: PersonnelFormValues
      access?: PersonAccessPayload
      note: string
      mediaAssignments?: TicketMediaAssignment[]
    }) =>
      resolveTicket(ticket.id, {
        changes: formValuesToPayload(input.values, input.access),
        note: input.note.trim() || undefined,
        mediaAssignments: input.mediaAssignments,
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

function useModificationMedia(
  person: Personnel,
  access: PersonAccessPayload | null,
  setAccess: (next: PersonAccessPayload) => void,
  mediaTypes: TicketOptions['mediaTypes'],
) {
  const canManageMedia = useAuth().can('media.manage')
  const media = useCreationMediaAssignments(
    access ?? emptyAccessPayload(),
    setAccess,
  )
  const existingTypeIds = useMemo(
    () => person.media.map((item) => item.mediaTypeId),
    [person.media],
  )
  const requirements = useMemo(
    () =>
      access
        ? missingRequiredMediaTypesForAccess(
            access,
            mediaTypes,
            existingTypeIds,
          )
        : [],
    [access, mediaTypes, existingTypeIds],
  )
  return { canManageMedia, media, requirements }
}

function useModificationForm(
  ticket: TicketDetail,
  person: Personnel,
  options: ModificationComparisonOptions,
) {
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
  return {
    form,
    note,
    setNote,
    access,
    setAccess,
    accessOptions,
    buildingId,
    buildings,
    floors,
  }
}

export function useModificationResolve({
  ticket,
  person,
  options,
  mediaTypes,
  onClose,
}: {
  ticket: TicketDetail
  person: Personnel
  options: ModificationComparisonOptions
  mediaTypes: TicketOptions['mediaTypes']
  onClose: () => void
}) {
  const {
    form,
    note,
    setNote,
    access,
    setAccess,
    accessOptions,
    buildingId,
    buildings,
    floors,
  } = useModificationForm(ticket, person, options)
  const { canManageMedia, media, requirements } = useModificationMedia(
    person,
    access,
    setAccess,
    mediaTypes,
  )
  const mutation = useResolveMutation(ticket, onClose)
  const submit = form.handleSubmit((values) => {
    mutation.mutate({
      values,
      access: access ?? undefined,
      note,
      mediaAssignments: canManageMedia ? media.forSubmit() : [],
    })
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
    canManageMedia,
    media,
    requirements,
    personName: `${person.firstName} ${person.lastName}`,
    mutation,
    submit,
    note,
    setNote,
  }
}
