import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/features/auth'
import {
  accessPayloadFromPerson,
  type PersonAccessPayload,
  type Personnel,
} from '@/features/personnel'
import { resolveTicket, type TicketMediaAssignment } from '../api/tickets-api'
import { missingRequiredMediaTypesForAccess } from '../domain/media-options'
import { requestedTicketAccess } from '../domain/ticket-access-request'
import type { TicketDetail, TicketOptions } from '../schemas'
import { useCreationMediaAssignments } from './use-creation-media-assignments'

function useResolveMutation(ticket: TicketDetail, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      note: string
      mediaAssignments?: TicketMediaAssignment[]
    }) =>
      resolveTicket(ticket.id, {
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

function resultingAccess(
  ticket: TicketDetail,
  person: Personnel,
): PersonAccessPayload {
  return (
    requestedTicketAccess(ticket.requestData) ?? accessPayloadFromPerson(person)
  )
}

function useModificationMedia(
  ticket: TicketDetail,
  person: Personnel,
  mediaTypes: TicketOptions['mediaTypes'],
) {
  const canManageMedia = useAuth().can('media.manage')
  const access = useMemo(
    () => resultingAccess(ticket, person),
    [ticket, person],
  )
  const media = useCreationMediaAssignments(access, () => {})
  const existingTypeIds = useMemo(
    () => person.media.map((item) => item.mediaTypeId),
    [person.media],
  )
  const requirements = useMemo(
    () =>
      missingRequiredMediaTypesForAccess(access, mediaTypes, existingTypeIds),
    [access, mediaTypes, existingTypeIds],
  )
  return { canManageMedia, media, requirements }
}

export function useModificationResolve({
  ticket,
  person,
  mediaTypes,
  onClose,
}: {
  ticket: TicketDetail
  person: Personnel
  mediaTypes: TicketOptions['mediaTypes']
  onClose: () => void
}) {
  const [note, setNote] = useState('')
  const { canManageMedia, media, requirements } = useModificationMedia(
    ticket,
    person,
    mediaTypes,
  )
  const mutation = useResolveMutation(ticket, onClose)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    mutation.mutate({
      note,
      mediaAssignments: canManageMedia ? media.forSubmit() : [],
    })
  }
  return {
    note,
    setNote,
    canManageMedia,
    media,
    requirements,
    personName: `${person.firstName} ${person.lastName}`,
    mutation,
    submit,
  }
}
