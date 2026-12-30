import { Minus, Plus } from 'lucide-react'

import {
  personAccessPayloadSchema,
  type PersonAccessOptions,
  type PersonAccessPayload,
  type Personnel,
} from '@/features/personnel'
import { accessDiff, type AccessDiff } from '../domain/access-diff'
import {
  requestDataEntries,
  type TicketDataLabels,
} from '../domain/ticket-data'
import type { TicketDetail } from '../schemas'
import { TicketDataBlock } from './ticket-data-block'

function DiffGroup({
  label,
  tone,
  items,
}: {
  label: string
  tone: 'add' | 'remove'
  items: string[]
}) {
  if (items.length === 0) return null
  const Icon = tone === 'add' ? Plus : Minus
  const toneClass =
    tone === 'add'
      ? 'border-success/30 bg-success/10 text-success'
      : 'border-destructive/30 bg-destructive/10 text-destructive'
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <span
            key={item}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${toneClass}`}
          >
            <Icon aria-hidden="true" className="size-3" />
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}

function diffTotal(diff: AccessDiff): number {
  return (
    diff.addedFloors.length +
    diff.removedFloors.length +
    diff.addedSpecials.length +
    diff.removedSpecials.length
  )
}

function AccessDiffView({
  person,
  requested,
  options,
}: {
  person: Personnel
  requested: PersonAccessPayload
  options: PersonAccessOptions
}) {
  const diff = accessDiff(person, requested, options)
  if (diffTotal(diff) === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        La solicitud coincide con los accesos actuales.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <DiffGroup
        label="Agregar"
        tone="add"
        items={[...diff.addedFloors, ...diff.addedSpecials]}
      />
      <DiffGroup
        label="Quitar"
        tone="remove"
        items={[...diff.removedFloors, ...diff.removedSpecials]}
      />
    </div>
  )
}

export function TicketAccessSummary({
  ticket,
  person,
  options,
  labels,
  loading,
}: {
  ticket: TicketDetail
  person: Personnel | null
  options: PersonAccessOptions | undefined
  labels: TicketDataLabels
  loading: boolean
}) {
  if (loading) {
    return <p className="text-sm text-muted-foreground">Cargando accesos…</p>
  }
  const requested = personAccessPayloadSchema.safeParse(
    ticket.requestData.access,
  )
  if (!requested.success || !person || !options) {
    return (
      <TicketDataBlock
        title="Accesos solicitados"
        entries={requestDataEntries(
          'modification',
          { access: ticket.requestData.access },
          labels,
        )}
      />
    )
  }
  return (
    <AccessDiffView
      person={person}
      requested={requested.data}
      options={options}
    />
  )
}
