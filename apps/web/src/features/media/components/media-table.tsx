import { EllipsisIcon } from 'lucide-react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import type { Media } from '../schemas'
import { MediaCards } from './media-cards'

type MediaActions = {
  onOpen: (id: string) => void
  onAssign?: (id: string) => void
  onEdit?: (media: Media) => void
}

function RowActions({
  media,
  actions,
}: {
  media: Media
  actions: MediaActions
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Acciones del medio"
          className="size-11"
          onClick={(event) => event.stopPropagation()}
        >
          <EllipsisIcon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => actions.onOpen(media.id)}>
          Ver detalle
        </DropdownMenuItem>
        {media.status === 'available' && actions.onAssign ? (
          <DropdownMenuItem onSelect={() => actions.onAssign?.(media.id)}>
            Asignar
          </DropdownMenuItem>
        ) : null}
        {media.status !== 'retired' && actions.onEdit ? (
          <DropdownMenuItem onSelect={() => actions.onEdit?.(media)}>
            Editar
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function mediaColumns(actions: MediaActions): Array<DataTableColumn<Media>> {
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
        <MediaTypeLabel
          name={media.mediaTypeName}
          color={media.mediaTypeColor}
          className="text-muted-foreground"
        />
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
      cell: (media) => <RowActions media={media} actions={actions} />,
    },
  ]
}

export function MediaTable({
  items,
  onOpen,
  onAssign,
  onEdit,
}: {
  items: Media[]
  onOpen: (id: string) => void
  onAssign?: (id: string) => void
  onEdit?: (media: Media) => void
}) {
  const actions = { onOpen, onAssign, onEdit }
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(media) => media.id}
          columns={mediaColumns(actions)}
          onRowClick={(media) => onOpen(media.id)}
        />
      </div>
      <div className="lg:hidden">
        <MediaCards
          items={items}
          onOpen={onOpen}
          onAssign={onAssign}
          onEdit={onEdit}
        />
      </div>
    </>
  )
}
