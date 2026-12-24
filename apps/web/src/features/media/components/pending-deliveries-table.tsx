import { Eye } from 'lucide-react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import { IconButton } from '@/components/ui/icon-button'
import { assignmentOriginLabels } from '../domain/labels'
import {
  nextDeliveryAction,
  pendingDeliveryActionLabels,
  type PendingDeliveryAction,
} from '../domain/pending-deliveries'
import type { PendingDeliveryItem } from '../schemas'

function originTone(origin: PendingDeliveryItem['origin']) {
  return origin === 'replacement' ? 'warning' : 'info'
}

function nextStepTone(action: PendingDeliveryAction) {
  if (action === 'program') return 'info'
  if (action === 'responsiva') return 'warning'
  return 'success'
}

function OriginBadge({ origin }: { origin: PendingDeliveryItem['origin'] }) {
  return (
    <StatusBadge tone={originTone(origin)}>
      {assignmentOriginLabels[origin] ?? origin}
    </StatusBadge>
  )
}

function NextStepBadge({ item }: { item: PendingDeliveryItem }) {
  const action = nextDeliveryAction(item)
  return (
    <StatusBadge tone={nextStepTone(action)}>
      {pendingDeliveryActionLabels[action]}
    </StatusBadge>
  )
}

function ViewButton({
  item,
  onOpen,
}: {
  item: PendingDeliveryItem
  onOpen: (mediaId: string) => void
}) {
  return (
    <IconButton
      icon={<Eye aria-hidden="true" />}
      label={`Ver ${item.identifier ?? 'medio'}`}
      size="sm"
      onClick={() => onOpen(item.mediaId)}
    />
  )
}

function PendingColumns(
  onOpen: (mediaId: string) => void,
): Array<DataTableColumn<PendingDeliveryItem>> {
  return [
    {
      id: 'identifier',
      header: 'Folio',
      cell: (item) => (
        <span className="font-medium">{item.identifier ?? 'Sin folio'}</span>
      ),
    },
    {
      id: 'type',
      header: 'Tipo',
      cell: (item) => (
        <MediaTypeLabel
          name={item.mediaTypeName}
          color={item.mediaTypeColor}
          variant="badge"
        />
      ),
    },
    {
      id: 'person',
      header: 'Persona',
      cell: (item) => item.personName,
    },
    {
      id: 'assigned',
      header: 'Asignado',
      hideBelow: 'xl',
      cell: (item) => item.assignedAt.slice(0, 10),
    },
    {
      id: 'origin',
      header: 'Movimiento',
      cell: (item) => <OriginBadge origin={item.origin} />,
    },
    {
      id: 'next',
      header: 'Siguiente paso',
      cell: (item) => <NextStepBadge item={item} />,
    },
    {
      id: 'actions',
      header: 'Acciones',
      align: 'right',
      cell: (item) => <ViewButton item={item} onOpen={onOpen} />,
    },
  ]
}

function PendingCard({
  item,
  onOpen,
}: {
  item: PendingDeliveryItem
  onOpen: (mediaId: string) => void
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{item.identifier ?? 'Sin folio'}</p>
          <MediaTypeLabel
            name={item.mediaTypeName}
            color={item.mediaTypeColor}
            variant="badge"
          />
        </div>
        <NextStepBadge item={item} />
      </div>
      <p className="text-sm">{item.personName}</p>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>Asignado {item.assignedAt.slice(0, 10)}</span>
        <OriginBadge origin={item.origin} />
      </div>
      <ViewButton item={item} onOpen={onOpen} />
    </article>
  )
}

export function PendingDeliveriesTable({
  items,
  onOpen,
}: {
  items: PendingDeliveryItem[]
  onOpen: (mediaId: string) => void
}) {
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(item) => item.assignmentId}
          columns={PendingColumns(onOpen)}
          onRowClick={(item) => onOpen(item.mediaId)}
        />
      </div>
      <div className="flex flex-col gap-3 lg:hidden">
        {items.map((item) => (
          <PendingCard key={item.assignmentId} item={item} onOpen={onOpen} />
        ))}
      </div>
    </>
  )
}
