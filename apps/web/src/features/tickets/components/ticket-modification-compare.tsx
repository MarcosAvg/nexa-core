import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, User } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { LoadingList } from '@/components/shared/loading-list'
import { ResolutionNoteField } from '@/components/shared/resolution-note-field'
import {
  formValuesToPayload,
  type PersonAccessPayload,
  type Personnel,
  type PersonnelFormValues,
} from '@/features/personnel'
import { cn } from '@/lib/utils'
import { resolveTicket } from '../api/tickets-api'
import {
  modificationComparison,
  proposedPersonnelValues,
} from '../domain/modification-comparison'
import { useTicketPersonnelOptions } from '../hooks/use-ticket-personnel-options'
import type { TicketDetail } from '../schemas'
import { ModificationAccessSummary } from './ticket-modification-access'
import { ticketAccessRequest } from './ticket-access-resolve'

function useCompareMutation(ticket: TicketDetail, onClose: () => void) {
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

function PersonHeader({
  person,
  unitName,
}: {
  person: Personnel
  unitName: string
}) {
  const mediaTypes = [
    ...new Set(person.media.map((item) => item.mediaTypeName)),
  ]
  const employee = person.employeeNumber
    ? `No. empleado: ${person.employeeNumber} · `
    : ''
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <User aria-hidden="true" className="size-5" />
        </div>
        <div>
          <p className="font-semibold">
            {person.firstName} {person.lastName}
          </p>
          <p className="text-xs text-muted-foreground">
            {employee}
            {unitName}
          </p>
        </div>
      </div>
      {mediaTypes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {mediaTypes.map((name) => (
            <span
              key={name}
              className="rounded-md border bg-card px-2 py-0.5 text-xs font-medium"
            >
              {name}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function ValueBox({
  label,
  value,
  highlight,
  muted,
}: {
  label: string
  value: string
  highlight: boolean
  muted?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-lg border p-3',
        highlight
          ? 'border-warning/40 bg-warning/15 ring-1 ring-warning/25'
          : muted
            ? 'border-border bg-muted/40'
            : 'border-border bg-card',
      )}
    >
      <p
        className={cn(
          'mb-1 text-[10px] font-semibold tracking-wider uppercase',
          highlight ? 'text-warning-foreground' : 'text-muted-foreground',
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          'text-sm break-words',
          highlight ? 'font-semibold' : 'text-foreground',
        )}
      >
        {value}
      </p>
    </div>
  )
}

function ComparisonRow({
  row,
}: {
  row: ReturnType<typeof modificationComparison>[number]
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-4">
      <ValueBox
        label={`${row.label} (Actual)`}
        value={row.currentLabel}
        highlight={false}
        muted
      />
      <div className="flex items-center justify-center">
        {row.changed ? (
          <span className="flex size-6 items-center justify-center rounded-full bg-warning/20 text-warning-foreground">
            <ArrowRight
              aria-hidden="true"
              className="size-3.5 rotate-90 sm:rotate-0"
            />
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">=</span>
        )}
      </div>
      <ValueBox
        label={`${row.label} (Propuesto)`}
        value={row.proposedLabel}
        highlight={row.changed}
      />
    </div>
  )
}

function ComparisonList({
  rows,
}: {
  rows: ReturnType<typeof modificationComparison>
}) {
  const changedCount = rows.filter((row) => row.changed).length
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        {changedCount === 0
          ? 'La solicitud coincide con los datos actuales.'
          : `${changedCount} campo(s) con cambios`}
      </p>
      <div className="hidden gap-4 sm:grid sm:grid-cols-[1fr_auto_1fr]">
        <p className="text-center text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Datos actuales
        </p>
        <span />
        <p className="text-center text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Datos propuestos
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:gap-3">
        {rows.map((row) => (
          <ComparisonRow key={row.key} row={row} />
        ))}
      </div>
    </div>
  )
}

function unitNameFor(
  person: Personnel,
  units: Array<{ id: string; name: string }>,
) {
  return (
    units.find((unit) => unit.id === person.organizationalUnitId)?.name ??
    'Sin unidad'
  )
}

export function TicketModificationCompare({
  ticket,
  person,
  onClose,
}: {
  ticket: TicketDetail
  person: Personnel
  onClose: () => void
}) {
  const options = useTicketPersonnelOptions()
  const requestedAccess = ticketAccessRequest(ticket)
  const mutation = useCompareMutation(ticket, onClose)
  const [note, setNote] = useState('')
  if (options.error) return <ErrorAlert error={options.error} />
  if (options.isLoading) return <LoadingList rows={4} />
  const comparisonOptions = {
    units: options.units,
    nodes: options.nodes,
    accounts: options.accounts,
    schedules: options.schedules,
  }
  const rows = modificationComparison(
    person,
    ticket.requestData,
    comparisonOptions,
  )
  const unitName = unitNameFor(person, options.units)
  const submit = () => {
    const values = proposedPersonnelValues(
      person,
      ticket.requestData,
      comparisonOptions,
    )
    mutation.mutate({ values, access: requestedAccess ?? undefined, note })
  }
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <PersonHeader person={person} unitName={unitName} />
      <ComparisonList rows={rows} />
      <ModificationAccessSummary ticket={ticket} person={person} />
      <FormSection title="Resolución" className="gap-3 p-3">
        <ResolutionNoteField value={note} onChange={setNote} />
      </FormSection>
      <FormActions
        error={mutation.error}
        isPending={mutation.isPending}
        submitLabel="Resolver"
        onCancel={onClose}
      />
    </form>
  )
}
