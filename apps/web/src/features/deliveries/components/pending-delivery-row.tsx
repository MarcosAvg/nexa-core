import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { assignmentOriginLabels } from '@/features/media'
import {
  nextDeliveryAction,
  pendingDeliveryActionLabels,
  type PendingDeliveryAction,
} from '../domain/pending-deliveries'
import type { PendingDeliveryEntry } from '../schemas'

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

export function DeliveryRow({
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
