import { ArrowRight, User } from 'lucide-react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import { LoadingList } from '@/components/shared/loading-list'
import { type Personnel } from '@/features/personnel'
import { cn } from '@/lib/utils'
import { modificationComparison } from '../domain/modification-comparison'
import { useModificationResolve } from '../hooks/use-modification-resolve'
import { useTicketPersonnelOptions } from '../hooks/use-ticket-personnel-options'
import type { TicketDetail, TicketOptions } from '../schemas'
import { ModificationAccessSummary } from './ticket-modification-access'
import { ModificationResolveForm } from './ticket-modification-form'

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
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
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
              className="rounded-md border bg-muted/50 px-2 py-0.5 text-xs font-medium"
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
          ? 'border-warning/40 bg-warning-soft ring-1 ring-warning/25'
          : muted
            ? 'border-border/70 bg-muted/40'
            : 'border-border bg-background/60',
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
          <span className="flex size-6 items-center justify-center rounded-full bg-warning-soft-hover text-warning-foreground">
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
    <FormSection
      title="Cambios solicitados"
      description={
        changedCount === 0
          ? 'La solicitud coincide con los datos actuales.'
          : `${changedCount} campo(s) con cambios`
      }
    >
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
    </FormSection>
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

function ModificationCompareBody({
  ticket,
  person,
  mediaTypes,
  rows,
  showDataComparison,
  unitName,
  onClose,
}: {
  ticket: TicketDetail
  person: Personnel
  mediaTypes: TicketOptions['mediaTypes']
  rows: ReturnType<typeof modificationComparison>
  showDataComparison: boolean
  unitName: string
  onClose: () => void
}) {
  const form = useModificationResolve({ ticket, person, mediaTypes, onClose })
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={form.submit}>
      <PersonHeader person={person} unitName={unitName} />
      {showDataComparison ? <ComparisonList rows={rows} /> : null}
      <ModificationAccessSummary ticket={ticket} person={person} />
      <ModificationResolveForm
        ticketId={ticket.id}
        requirements={form.requirements}
        personName={form.personName}
        canManageMedia={form.canManageMedia}
        onAssignmentChange={form.media.setAssignment}
        note={form.note}
        onNoteChange={form.setNote}
        error={form.mutation.error}
        pending={form.mutation.isPending}
        onClose={onClose}
      />
    </form>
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
  const showDataComparison = Object.keys(ticket.requestData).some(
    (key) => key !== 'access',
  )
  return (
    <ModificationCompareBody
      ticket={ticket}
      person={person}
      mediaTypes={options.mediaTypes}
      rows={rows}
      showDataComparison={showDataComparison}
      unitName={unitName}
      onClose={onClose}
    />
  )
}
