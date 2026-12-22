import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import type { Media } from '../schemas'
import { MediaCards } from './media-cards'

function OpenButton({
  id,
  onOpen,
}: {
  id: string
  onOpen: (id: string) => void
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => onOpen(id)}
    >
      Ver
    </Button>
  )
}

function mediaColumns(
  onOpen: (id: string) => void,
): Array<DataTableColumn<Media>> {
  return [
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
      header: 'Edificios del tipo',
      hideBelow: 'xl',
      cell: (media) => `${media.typeBuildingIds.length} edificios`,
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
      cell: (media) => <OpenButton id={media.id} onOpen={onOpen} />,
    },
  ]
}

export function MediaTable({
  items,
  onOpen,
}: {
  items: Media[]
  onOpen: (id: string) => void
}) {
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(media) => media.id}
          columns={mediaColumns(onOpen)}
          onRowClick={(media) => onOpen(media.id)}
        />
      </div>
      <div className="lg:hidden">
        <MediaCards items={items} onOpen={onOpen} />
      </div>
    </>
  )
}
