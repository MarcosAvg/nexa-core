import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import { LoadingList } from '@/components/shared/loading-list'
import { ResolutionNoteField } from '@/components/shared/resolution-note-field'
import {
  buildingOptions,
  floorsForBuilding,
  formValuesToPayload,
  PersonnelFields,
  personnelFormSchema,
  personnelInitialValues,
  type Personnel,
  type PersonnelFormValues,
} from '@/features/personnel'
import { ticketsKeys } from '@/lib/query-keys'
import { fetchTicketResolveContext, resolveTicket } from '../api/tickets-api'
import { defaultOutcome } from '../domain/ticket-rules'
import type { TicketDetail } from '../schemas'
import { useTicketPersonnelOptions } from '../hooks/use-ticket-personnel-options'
import { RequestedChangesPanel } from './requested-changes-panel'
import {
  TicketAccessResolve,
  ticketAccessRequest,
} from './ticket-access-resolve'

function useModificationMutation(ticket: TicketDetail, onClose: () => void) {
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

function useModificationForm(
  ticket: TicketDetail,
  person: Personnel,
  onClose: () => void,
) {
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
    defaultValues: personnelInitialValues(person),
  })
  const buildingId = useWatch({ control, name: 'buildingId' })
  const buildings = useMemo(
    () => buildingOptions(options.nodes),
    [options.nodes],
  )
  const floors = useMemo(
    () => floorsForBuilding(options.nodes, buildingId),
    [options.nodes, buildingId],
  )
  const mutation = useModificationMutation(ticket, onClose)
  return {
    options,
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    errors,
    buildings,
    floors,
    mutation,
  }
}

function OutcomeSection({
  outcome,
  error,
  note,
  onChange,
  onNoteChange,
}: {
  outcome: string
  error: string
  note: string
  onChange: (value: string) => void
  onNoteChange: (value: string) => void
}) {
  return (
    <FormSection title="Resultado" className="gap-3 p-3">
      <FormField
        id="ticket-resolve-outcome"
        label="Resultado"
        maxLength={200}
        value={outcome}
        error={error || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      <ResolutionNoteField value={note} onChange={onNoteChange} />
    </FormSection>
  )
}

function ModificationFormFields({
  ticket,
  form,
}: {
  ticket: TicketDetail
  form: ReturnType<typeof useModificationForm>
}) {
  return (
    <>
      <RequestedChangesPanel
        requestData={ticket.requestData}
        control={form.control}
        getValues={form.getValues}
        setValue={form.setValue}
        units={form.options.units}
        nodes={form.options.nodes}
        accounts={form.options.accounts}
        schedules={form.options.schedules}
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
    </>
  )
}

function ModificationFieldsForm({
  ticket,
  person,
  onClose,
}: {
  ticket: TicketDetail
  person: Personnel
  onClose: () => void
}) {
  const form = useModificationForm(ticket, person, onClose)
  const [outcome, setOutcome] = useState(defaultOutcome('modification'))
  const [note, setNote] = useState('')
  const [outcomeError, setOutcomeError] = useState('')
  const submit = form.handleSubmit((values) => {
    if (!outcome.trim()) {
      setOutcomeError('Indica el resultado')
      return
    }
    setOutcomeError('')
    form.mutation.mutate({ values, outcome, note })
  })
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
      {form.options.error ? <ErrorAlert error={form.options.error} /> : null}
      <OutcomeSection
        outcome={outcome}
        error={outcomeError}
        note={note}
        onNoteChange={setNote}
        onChange={(value) => {
          setOutcome(value)
          setOutcomeError('')
        }}
      />
      <ModificationFormFields ticket={ticket} form={form} />
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        submitLabel="Resolver"
        onCancel={onClose}
      />
    </form>
  )
}

export function TicketModificationResolve({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const person = useQuery({
    queryKey: ticketsKeys.resolveContext(ticket.id),
    queryFn: () => fetchTicketResolveContext(ticket.id),
  })
  if (person.error) return <ErrorAlert error={person.error} />
  if (person.data === undefined) return <LoadingList rows={4} />
  if (!person.data) {
    return (
      <ErrorAlert
        error={new Error('missing target')}
        fallback="La persona objetivo no está disponible."
      />
    )
  }
  if (ticketAccessRequest(ticket)) {
    return (
      <TicketAccessResolve
        ticket={ticket}
        person={person.data}
        onClose={onClose}
      />
    )
  }
  return (
    <ModificationFieldsForm
      key={person.data.id}
      ticket={ticket}
      person={person.data}
      onClose={onClose}
    />
  )
}
