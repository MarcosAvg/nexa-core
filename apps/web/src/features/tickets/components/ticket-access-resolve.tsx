import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { useAuth } from '@/features/auth'
import {
  accessPayloadFromPerson,
  fetchPersonAccessOptions,
  PersonAccessForm,
  personAccessPayloadSchema,
  type PersonAccessPayload,
  type Personnel,
} from '@/features/personnel'
import { personnelKeys } from '@/lib/query-keys'
import { resolveTicket, type TicketMediaAssignment } from '../api/tickets-api'
import { missingRequiredMediaTypesForAccess } from '../domain/media-options'
import { useCreationMediaAssignments } from '../hooks/use-creation-media-assignments'
import { useTicketPersonnelOptions } from '../hooks/use-ticket-personnel-options'
import type { TicketDetail, TicketOptions } from '../schemas'
import { CreationMediaSection } from './ticket-creation-media'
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
    mutationFn: (input: {
      access: PersonAccessPayload
      mediaAssignments?: TicketMediaAssignment[]
    }) =>
      resolveTicket(ticket.id, {
        access: input.access,
        note: note.trim() || undefined,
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
  return { query, mutation, note, setNote }
}

function useAccessMedia(
  person: Personnel,
  access: PersonAccessPayload,
  setAccess: (next: PersonAccessPayload) => void,
) {
  const { mediaTypes } = useTicketPersonnelOptions()
  const canManageMedia = useAuth().can('media.manage')
  const media = useCreationMediaAssignments(access, setAccess)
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

function RequestedAccessSummary({
  ticket,
  person,
  requested,
  options,
}: {
  ticket: TicketDetail
  person: Personnel
  requested: PersonAccessPayload | null
  options: Awaited<ReturnType<typeof fetchPersonAccessOptions>>
}) {
  if (!requested) return null
  return (
    <TicketAccessSummary
      ticket={ticket}
      person={person}
      options={options}
      loading={false}
    />
  )
}

function AccessFormSection({
  ticket,
  person,
  requested,
  options,
  access,
  resolution,
  media,
  requirements,
  canManageMedia,
  onClose,
}: {
  ticket: TicketDetail
  person: Personnel
  requested: PersonAccessPayload | null
  options: Awaited<ReturnType<typeof fetchPersonAccessOptions>>
  access: PersonAccessPayload
  resolution: ReturnType<typeof useAccessResolution>
  media: ReturnType<typeof useCreationMediaAssignments>
  requirements: TicketOptions['mediaTypes']
  canManageMedia: boolean
  onClose: () => void
}) {
  const { mutation } = resolution
  return (
    <PersonAccessForm
      options={options}
      person={person}
      initial={requested ?? undefined}
      value={access}
      onChange={media.updateAccess}
      pending={mutation.isPending}
      error={mutation.error}
      submitLabel="Resolver"
      pendingLabel="Resolviendo…"
      note={resolution.note}
      onNoteChange={resolution.setNote}
      onCancel={onClose}
      onSubmit={(input) =>
        mutation.mutate({
          access: input,
          mediaAssignments: canManageMedia ? media.forSubmit() : [],
        })
      }
    >
      <CreationMediaSection
        ticketId={ticket.id}
        requirements={requirements}
        personName={`${person.firstName} ${person.lastName}`}
        canManageMedia={canManageMedia}
        onAssignmentChange={media.setAssignment}
        onRemoveFloors={media.clearType}
      />
    </PersonAccessForm>
  )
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
  const requested = ticketAccessRequest(ticket)
  const [access, setAccess] = useState<PersonAccessPayload>(
    () => requested ?? accessPayloadFromPerson(person),
  )
  const resolution = useAccessResolution(ticket, onClose)
  const { query } = resolution
  const { canManageMedia, media, requirements } = useAccessMedia(
    person,
    access,
    setAccess,
  )
  if (query.error) return <ErrorAlert error={query.error} />
  if (query.isLoading) return <LoadingList rows={3} />
  if (!query.data) return null
  return (
    <>
      <RequestedAccessSummary
        ticket={ticket}
        person={person}
        requested={requested}
        options={query.data}
      />
      <AccessFormSection
        ticket={ticket}
        person={person}
        requested={requested}
        options={query.data}
        access={access}
        resolution={resolution}
        media={media}
        requirements={requirements}
        canManageMedia={canManageMedia}
        onClose={onClose}
      />
    </>
  )
}
