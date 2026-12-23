import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import { ResolutionNoteField } from '@/components/shared/resolution-note-field'
import {
  buildingOptions,
  DuplicateWarning,
  floorsForBuilding,
  formValuesToPayload,
  PersonnelFields,
  personnelFormSchema,
  personnelInitialValues,
  useDuplicatePeople,
  type PersonnelFormValues,
} from '@/features/personnel'
import { resolveTicket } from '../api/tickets-api'
import { defaultOutcome } from '../domain/ticket-rules'
import type { TicketDetail } from '../schemas'
import { useTicketPersonnelOptions } from '../hooks/use-ticket-personnel-options'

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

function useCreationResolveMutation(ticket: TicketDetail, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      values: PersonnelFormValues
      outcome: string
      note: string
    }) =>
      resolveTicket(ticket.id, {
        outcome: input.outcome.trim(),
        changes: { ...formValuesToPayload(input.values) },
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
    formState: { errors },
  } = useForm<PersonnelFormValues>({
    resolver: zodResolver(personnelFormSchema),
    defaultValues: creationInitialValues(ticket.requestData),
  })
  const buildingId = useWatch({ control, name: 'buildingId' })
  const firstName = useWatch({ control, name: 'firstName' })
  const lastName = useWatch({ control, name: 'lastName' })
  const { duplicates } = useDuplicatePeople(firstName, lastName)
  const buildings = useMemo(
    () => buildingOptions(options.nodes),
    [options.nodes],
  )
  const floors = useMemo(
    () => floorsForBuilding(options.nodes, buildingId),
    [options.nodes, buildingId],
  )
  const [outcome, setOutcome] = useState(defaultOutcome('creation'))
  const [note, setNote] = useState('')
  const [outcomeError, setOutcomeError] = useState('')
  const mutation = useCreationResolveMutation(ticket, onClose)
  const submit = handleSubmit((values) => {
    if (!outcome.trim()) {
      setOutcomeError('Indica el resultado')
      return
    }
    setOutcomeError('')
    mutation.mutate({ values, outcome, note })
  })
  return {
    options,
    register,
    control,
    getValues,
    setValue,
    errors,
    buildings,
    floors,
    duplicates,
    outcome,
    setOutcome,
    outcomeError,
    setOutcomeError,
    note,
    setNote,
    mutation,
    submit,
  }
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
      <FormSection title="Resultado" className="gap-3 p-3">
        <FormField
          id="ticket-resolve-outcome"
          label="Resultado"
          maxLength={200}
          value={form.outcome}
          error={form.outcomeError || undefined}
          onChange={(event) => {
            form.setOutcome(event.target.value)
            form.setOutcomeError('')
          }}
        />
        <ResolutionNoteField value={form.note} onChange={form.setNote} />
      </FormSection>
      <DuplicateWarning
        duplicates={form.duplicates}
        units={form.options.units}
        nodes={form.options.nodes}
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
        accounts={form.options.accounts}
        schedules={form.options.schedules}
      />
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        submitLabel="Resolver"
        onCancel={onClose}
      />
    </form>
  )
}
