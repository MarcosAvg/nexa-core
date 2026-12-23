import { Eye, Pencil, Plus, RefreshCw, type LucideIcon } from 'lucide-react'
import type { MouseEvent } from 'react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import type { Media } from '../schemas'
import { MediaCards } from './media-cards'

type MediaActions = {
  onOpen: (id: string) => void
  onAssign?: (id: string) => void
  onEdit?: (media: Media) => void
  onReplace?: (media: Media) => void
}

function run(event: MouseEvent, action: () => void) {
  event.stopPropagation()
  action()
}

type ActionButtonProps = {
  icon: LucideIcon
  label: string
  variant?: 'default' | 'outline' | 'info'
  onClick: (event: MouseEvent) => void
}

function ActionButton({
  icon: Icon,
  label,
  variant = 'outline',
  onClick,
}: ActionButtonProps) {
  return (
    <Button type="button" variant={variant} size="sm" onClick={onClick}>
      <Icon aria-hidden="true" />
      {label}
    </Button>
  )
}

function RowActions({
  media,
  actions,
}: {
  media: Media
  actions: MediaActions
}) {
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      <ActionButton
        icon={Eye}
        label="Ver"
        onClick={(event) => run(event, () => actions.onOpen(media.id))}
      />
      {media.status === 'available' && actions.onAssign ? (
        <ActionButton
          icon={Plus}
          label="Asignar"
          variant="default"
          onClick={(event) => run(event, () => actions.onAssign?.(media.id))}
        />
      ) : null}
      {media.status !== 'retired' && actions.onEdit ? (
        <ActionButton
          icon={Pencil}
          label="Editar"
          onClick={(event) => run(event, () => actions.onEdit?.(media))}
        />
      ) : null}
      {media.status !== 'retired' && actions.onReplace ? (
        <ActionButton
          icon={RefreshCw}
          label="Reponer"
          variant="info"
          onClick={(event) => run(event, () => actions.onReplace?.(media))}
        />
      ) : null}
    </div>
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
          variant="badge"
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
  onReplace,
}: {
  items: Media[]
  onOpen: (id: string) => void
  onAssign?: (id: string) => void
  onEdit?: (media: Media) => void
  onReplace?: (media: Media) => void
}) {
  const actions = { onOpen, onAssign, onEdit, onReplace }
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
          onReplace={onReplace}
        />
      </div>
    </>
  )
}
