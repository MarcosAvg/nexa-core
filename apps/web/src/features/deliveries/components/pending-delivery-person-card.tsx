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
    <StatusBadge tone={originTone(origin)}>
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
    <li className="flex flex-wrap items-center justify-between gap-3 p-3">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <MediaTypeLabel
            name={item.mediaTypeName}
            color={item.mediaTypeColor}
            variant="badge"
          />
          <span className="text-sm font-medium">
            {item.identifier ?? 'Sin folio'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <OriginBadge origin={item.origin} />
          <span className="text-muted-foreground">
            Asignado {item.assignedAt.slice(0, 10)}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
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

export function PendingDeliveryPersonCard({
  person,
  onOpenPerson,
  onOpenMedia,
}: {
  person: PendingDeliveryPerson
  onOpenPerson?: (personId: string) => void
  onOpenMedia?: (mediaId: string) => void
}) {
  const countLabel =
    person.pendingCount === 1
      ? '1 pendiente'
      : `${person.pendingCount} pendientes`
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <p className="font-semibold">{person.personName}</p>
          <p className="text-xs text-muted-foreground">
            {person.employeeNumber ?? 'Sin número'}
            {person.unitName ? ` · ${person.unitName}` : ''}
          </p>
        </div>
        <StatusBadge tone="info">{countLabel}</StatusBadge>
      </div>
      <ul className="flex flex-col divide-y rounded-lg border">
        {person.deliveries.map((item) => (
          <DeliveryRow
            key={item.assignmentId}
            item={item}
            onOpenMedia={onOpenMedia}
          />
        ))}
      </ul>
      {onOpenPerson ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 self-start"
          onClick={() => onOpenPerson(person.personId)}
        >
          Ver persona
        </Button>
      ) : null}
    </article>
  )
}
