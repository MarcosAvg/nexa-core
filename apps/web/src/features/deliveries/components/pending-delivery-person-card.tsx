import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { assignmentOriginLabels } from '@/features/media'
import {
  nextDeliveryAction,
  pendingDeliveryActionLabels,
  type PendingDeliveryAction,
} from '../domain/pending-deliveries'
import type { PendingDeliveryEntry, PendingDeliveryPerson } from '../schemas'

function originTone(origin: PendingDeliveryEntry['origin']) {
  return origin === 'replacement' ? 'warning' : 'info'
}

function nextStepTone(action: PendingDeliveryAction) {
  if (action === 'program') return 'info'
  if (action === 'responsiva') return 'warning'
  return 'success'
}

function OriginBadge({ origin }: { origin: PendingDeliveryEntry['origin'] }) {
  return (
    <StatusBadge tone={originTone(origin)} className="px-2 py-0 text-[11px]">
      {assignmentOriginLabels[origin] ?? origin}
    </StatusBadge>
  )
}

function NextStepBadge({ item }: { item: PendingDeliveryEntry }) {
  const action = nextDeliveryAction(item)
  return (
    <StatusBadge tone={nextStepTone(action)}>
      {pendingDeliveryActionLabels[action]}
    </StatusBadge>
  )
}

function DeliveryRow({
  item,
  onOpenMedia,
}: {
  item: PendingDeliveryEntry
  onOpenMedia?: (mediaId: string) => void
}) {
  return (
    <li className="grid gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <MediaTypeLabel
            name={item.mediaTypeName}
            color={item.mediaTypeColor}
            variant="badge"
          />
          <span className="truncate text-sm font-semibold">
            {item.identifier ?? 'Sin folio'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <OriginBadge origin={item.origin} />
          <span>Asignado {item.assignedAt.slice(0, 10)}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-start gap-2 sm:justify-end">
        <NextStepBadge item={item} />
        {onOpenMedia ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={() => onOpenMedia(item.mediaId)}
          >
            Ver medio
          </Button>
        ) : null}
      </div>
    </li>
  )
}

function PersonHeader({
  person,
  onOpenPerson,
}: {
  person: PendingDeliveryPerson
  onOpenPerson?: (personId: string) => void
}) {
  const countLabel =
    person.pendingCount === 1
      ? '1 pendiente'
      : `${person.pendingCount} pendientes`
  const mediaTypes = [
    ...new Set(person.deliveries.map((item) => item.mediaTypeName)),
  ].join(' · ')
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-base font-semibold tracking-tight">
          {person.personName}
        </h2>
        <p className="text-xs text-muted-foreground">
          {person.employeeNumber ?? 'Sin número'}
          {person.unitName ? ` · ${person.unitName}` : ''}
        </p>
        {mediaTypes ? (
          <p className="text-xs font-medium text-foreground/80">{mediaTypes}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone="info">{countLabel}</StatusBadge>
        {onOpenPerson ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => onOpenPerson(person.personId)}
          >
            Ver persona
          </Button>
        ) : null}
      </div>
    </div>
  )
}

export function PendingDeliveryPersonCard({
  person,
  onOpenPerson,
  onOpenMedia,
}: {
  person: PendingDeliveryPerson
  onOpenPerson?: (personId: string) => void
  onOpenMedia?: (mediaId: string) => void
}) {
  return (
    <article className="overflow-hidden rounded-xl border bg-card">
      <PersonHeader person={person} onOpenPerson={onOpenPerson} />
      <ul className="flex flex-col divide-y border-t">
        {person.deliveries.map((item) => (
          <DeliveryRow
            key={item.assignmentId}
            item={item}
            onOpenMedia={onOpenMedia}
          />
        ))}
      </ul>
    </article>
  )
}
