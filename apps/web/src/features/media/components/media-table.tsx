import { Link } from '@tanstack/react-router'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import type { Media } from '../schemas'
import { MediaCards } from './media-cards'

const columns: Array<DataTableColumn<Media>> = [
  {
    id: 'identifier',
    header: 'Folio',
    cell: (media) => (
      <span className="font-medium">{media.identifier ?? 'Sin folio'}</span>
    ),
  },
  {
    id: 'type',
    header: 'Tipo',
    cell: (media) => (
      <span className="text-muted-foreground">{media.mediaTypeName}</span>
    ),
  },
  {
    id: 'assigned',
    header: 'Asignado a',
    hideBelow: 'xl',
    cell: (media) => (
      <span className="text-muted-foreground">
        {media.assignedPersonName ?? '—'}
      </span>
    ),
  },
  {
    id: 'scope',
    header: 'Ámbito del tipo',
    hideBelow: 'xl',
    cell: (media) => `${media.typeAccessNodeIds.length} ubicaciones`,
  },
  {
    id: 'status',
    header: 'Estado',
    hint: 'Estado actual en el ciclo de vida del medio.',
    cell: (media) => (
      <StatusBadge tone={mediaStatusTone(media.status)}>
        {mediaStatusLabels[media.status] ?? media.status}
      </StatusBadge>
    ),
  },
  {
    id: 'actions',
    header: 'Acciones',
    align: 'right',
    cell: (media) => (
      <Button asChild variant="outline" size="sm">
        <Link to="/medios/$id" params={{ id: media.id }}>
          Ver
        </Link>
      </Button>
    ),
  },
]

export function MediaTable({ items }: { items: Media[] }) {
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(media) => media.id}
          columns={columns}
        />
      </div>
      <div className="lg:hidden">
        <MediaCards items={items} />
      </div>
    </>
  )
}
