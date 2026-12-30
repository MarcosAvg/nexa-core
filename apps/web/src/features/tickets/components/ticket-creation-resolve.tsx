import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { ResolutionNoteField } from '@/components/shared/resolution-note-field'
import {
  buildingOptions,
  emptyAccessPayload,
  fetchPersonAccessOptions,
  floorsForBuilding,
  formValuesToPayload,
  PersonAccessSelector,
  personAccessPayloadSchema,
  PersonnelAccountSection,
  PersonnelFields,
  personnelFormSchema,
  personnelInitialValues,
  type PersonAccessPayload,
  type PersonnelFormValues,
} from '@/features/personnel'
import { resolveTicket } from '../api/tickets-api'
import type { TicketDetail } from '../schemas'
import { useTicketPersonnelOptions } from '../hooks/use-ticket-personnel-options'
import { TicketCreationAdjustments } from './ticket-creation-adjustments'
import { TicketCreationDuplicateReview } from './ticket-creation-duplicates'

function textValue(data: Record<string, unknown>, key: string, fallback = '') {
  return typeof data[key] === 'string' ? data[key] : fallback
}

function creationInitialValues(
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

function initialAccessFromRequest(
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

function useCreationResolve(ticket: TicketDetail, onClose: () => void) {
  const options = useTicketPersonnelOptions()
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PersonnelFormValues>({
    resolver: zodResolver(personnelFormSchema),
    defaultValues: creationInitialValues(ticket.requestData),
  })
  const buildingId = useWatch({ control, name: 'buildingId' })
  const firstName = useWatch({ control, name: 'firstName' })
  const lastName = useWatch({ control, name: 'lastName' })
  const buildings = useMemo(
    () => buildingOptions(options.nodes),
    [options.nodes],
  )
  const floors = useMemo(
    () => floorsForBuilding(options.nodes, buildingId),
    [options.nodes, buildingId],
  )
  const [note, setNote] = useState('')
  const [access, setAccess] = useState<PersonAccessPayload>(() =>
    initialAccessFromRequest(ticket.requestData),
  )
  const accessOptions = useQuery({
    queryKey: ['personnel', 'access-options'],
    queryFn: fetchPersonAccessOptions,
  })
  const mutation = useCreationResolveMutation(ticket, onClose)
  const submit = handleSubmit((values) => {
    mutation.mutate({ values, access, note })
  })
  return {
    options,
    register,
    control,
    getValues,
    setValue,
    reset,
    errors,
    buildings,
    floors,
    buildingId,
    firstName,
    lastName,
    access,
    setAccess,
    accessOptions,
    note,
    setNote,
    mutation,
    submit,
  }
}

function CreationAccessSection({
  form,
}: {
  form: ReturnType<typeof useCreationResolve>
}) {
  return (
    <FormSection title="Accesos autorizados" className="gap-3 p-3">
      {form.accessOptions.error ? (
        <ErrorAlert error={form.accessOptions.error} />
      ) : form.accessOptions.data ? (
        <PersonAccessSelector
          options={form.accessOptions.data}
          baseBuildingId={form.buildingId}
          value={form.access}
          onChange={form.setAccess}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Cargando accesos…</p>
      )}
    </FormSection>
  )
}

function CreationAccountSection({
  form,
}: {
  form: ReturnType<typeof useCreationResolve>
}) {
  return (
    <PersonnelAccountSection
      register={form.register}
      accounts={form.options.accounts}
    />
  )
}

export function TicketCreationResolve({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const form = useCreationResolve(ticket, onClose)
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={form.submit}>
      {form.options.error ? <ErrorAlert error={form.options.error} /> : null}
      <TicketCreationDuplicateReview
        firstName={form.firstName}
        lastName={form.lastName}
        units={form.options.units}
        nodes={form.options.nodes}
      />
      <TicketCreationAdjustments
        requestData={ticket.requestData}
        control={form.control}
        getValues={form.getValues}
        units={form.options.units}
        nodes={form.options.nodes}
        accounts={form.options.accounts}
        schedules={form.options.schedules}
        access={form.access}
        accessOptions={form.accessOptions.data}
        onReset={() => {
          form.reset(creationInitialValues(ticket.requestData))
          form.setAccess(initialAccessFromRequest(ticket.requestData))
        }}
      />
      <PersonnelFields
        register={form.register}
        errors={form.errors}
        control={form.control}
        getValues={form.getValues}
        setValue={form.setValue}
        units={form.options.units}
        buildings={form.buildings}
        floors={form.floors}
        schedules={form.options.schedules}
      />
      <CreationAccessSection form={form} />
      <CreationAccountSection form={form} />
      <FormSection title="Resolución" className="gap-3 p-3">
        <ResolutionNoteField value={form.note} onChange={form.setNote} />
      </FormSection>
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        submitLabel="Resolver"
        onCancel={onClose}
      />
    </form>
  )
}
