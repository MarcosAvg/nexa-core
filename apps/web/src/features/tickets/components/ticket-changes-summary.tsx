import { ArrowRight } from 'lucide-react'

import { personnelInitialValues, type Personnel } from '@/features/personnel'
import { getRequestedChanges } from '../domain/requested-changes'
import {
  requestDataEntries,
  type TicketDataLabels,
} from '../domain/ticket-data'
import type { TicketDetail } from '../schemas'
import { TicketDataBlock } from './ticket-data-block'

function ChangeRow({
  label,
  currentLabel,
  requestedLabel,
}: {
  label: string
  currentLabel: string
  requestedLabel: string
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/20 p-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <span className="text-xs font-semibold text-muted-foreground sm:w-44 sm:shrink-0">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">{currentLabel}</span>
        <ArrowRight
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
        <span className="rounded-md border border-warning/30 bg-warning-soft px-2 py-0.5 font-medium">
          {requestedLabel}
        </span>
      </div>
    </div>
  )
}

export function TicketChangesSummary({
  ticket,
  person,
  labels,
  loading,
}: {
  ticket: TicketDetail
  person: Personnel | null
  labels: TicketDataLabels
  loading: boolean
}) {
  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">Cargando comparación…</p>
    )
  }
  if (!person) {
    const data = { ...ticket.requestData }
    delete data.access
    return (
      <TicketDataBlock
        title="Datos solicitados"
        entries={requestDataEntries('modification', data, labels)}
      />
    )
  }
  const changes = getRequestedChanges({
    requestData: ticket.requestData,
    current: personnelInitialValues(person),
    units: labels.units ?? [],
    nodes: labels.nodes ?? [],
    accounts: labels.accounts ?? [],
    schedules: labels.schedules ?? [],
  })
  if (changes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        La solicitud coincide con los datos actuales o no contiene cambios
        válidos.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      {changes.map((change) => (
        <ChangeRow
          key={change.key}
          label={change.label}
          currentLabel={change.currentLabel}
          requestedLabel={change.requestedLabel}
        />
      ))}
    </div>
  )
}
