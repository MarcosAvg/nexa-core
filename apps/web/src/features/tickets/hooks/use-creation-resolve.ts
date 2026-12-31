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
  personAccessPayloadSchema,
  personnelFormSchema,
  personnelInitialValues,
  type PersonAccessPayload,
  type PersonnelFormValues,
} from '@/features/personnel'
import { personnelKeys } from '@/lib/query-keys'
import { resolveTicket, type TicketMediaAssignment } from '../api/tickets-api'
import { requiredMediaTypesForAccess } from '../domain/media-options'
import type { TicketDetail } from '../schemas'
import { useCreationMediaAssignments } from './use-creation-media-assignments'
import { useTicketPersonnelOptions } from './use-ticket-personnel-options'

function textValue(data: Record<string, unknown>, key: string, fallback = '') {
  return typeof data[key] === 'string' ? data[key] : fallback
}

export function creationInitialValues(
  requestData: Record<string, unknown>,
): PersonnelFormValues {
  return {
    ...personnelInitialValues(null),
    firstName: textValue(requestData, 'firstName'),
    lastName: textValue(requestData, 'lastName'),
    employeeNumber: textValue(requestData, 'employeeNumber'),
    email: textValue(requestData, 'email'),
    organizationalUnitId: textValue(requestData, 'organizationalUnitId'),
    areaTeam: textValue(requestData, 'areaTeam'),
    position: textValue(requestData, 'position'),
    buildingId: textValue(requestData, 'buildingId'),
    baseFloorId: textValue(requestData, 'baseFloorId'),
    scheduleStartTime: textValue(requestData, 'scheduleStartTime', '08:00'),
    scheduleEndTime: textValue(requestData, 'scheduleEndTime', '17:00'),
    scheduleId: textValue(requestData, 'scheduleId'),
    userId: textValue(requestData, 'userId'),
  }
}

export function initialAccessFromRequest(
  requestData: Record<string, unknown>,
): PersonAccessPayload {
  const parsed = personAccessPayloadSchema.safeParse(requestData.access)
  return parsed.success ? parsed.data : emptyAccessPayload()
}

function useCreationResolveMutation(ticket: TicketDetail, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      values: PersonnelFormValues
      access: PersonAccessPayload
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

function useCreationPersonForm(ticket: TicketDetail) {
  const options = useTicketPersonnelOptions()
  const form = useForm<PersonnelFormValues>({
    resolver: zodResolver(personnelFormSchema),
    defaultValues: creationInitialValues(ticket.requestData),
  })
  const buildingId = useWatch({ control: form.control, name: 'buildingId' })
  const firstName = useWatch({ control: form.control, name: 'firstName' })
  const lastName = useWatch({ control: form.control, name: 'lastName' })
  const buildings = useMemo(
    () => buildingOptions(options.nodes),
    [options.nodes],
  )
  const floors = useMemo(
    () => floorsForBuilding(options.nodes, buildingId),
    [options.nodes, buildingId],
  )
  return {
    options,
    form,
    buildingId,
    firstName,
    lastName,
    buildings,
    floors,
  }
}

export function useCreationResolve(ticket: TicketDetail, onClose: () => void) {
  const base = useCreationPersonForm(ticket)
  const { form, options, buildingId, firstName, lastName, buildings, floors } =
    base
  const [note, setNote] = useState('')
  const [access, setAccess] = useState<PersonAccessPayload>(() =>
    initialAccessFromRequest(ticket.requestData),
  )
  const accessOptions = useQuery({
    queryKey: personnelKeys.accessOptions,
    queryFn: fetchPersonAccessOptions,
  })
  const canManageMedia = useAuth().can('media.manage')
  const media = useCreationMediaAssignments(access, setAccess)
  const requirements = useMemo(
    () => requiredMediaTypesForAccess(access, options.mediaTypes),
    [access, options.mediaTypes],
  )
  const personName = `${firstName} ${lastName}`.trim()
  const mutation = useCreationResolveMutation(ticket, onClose)
  const submit = form.handleSubmit((values) => {
    mutation.mutate({
      values,
      access,
      note,
      mediaAssignments: canManageMedia ? media.forSubmit() : [],
    })
  })
  return {
    ...form,
    options,
    errors: form.formState.errors,
    buildings,
    floors,
    buildingId,
    firstName,
    lastName,
    access,
    accessOptions,
    canManageMedia,
    media,
    requirements,
    personName,
    note,
    setNote,
    mutation,
    submit,
  }
}
