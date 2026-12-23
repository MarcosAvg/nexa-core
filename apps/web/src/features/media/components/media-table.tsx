import { Eye, Pencil, Plus, RefreshCw, type LucideIcon } from 'lucide-react'
import type { MouseEvent } from 'react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import { IconButton, type IconButtonTone } from '@/components/ui/icon-button'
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
  tone?: IconButtonTone
  disabled?: boolean
  onClick: (event: MouseEvent) => void
}

function ActionButton({
  icon: Icon,
  label,
  tone = 'neutral',
  disabled,
  onClick,
}: ActionButtonProps) {
  return (
    <IconButton
      icon={<Icon aria-hidden="true" />}
      label={label}
      tone={tone}
      size="sm"
      disabled={disabled}
      onClick={onClick}
    />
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
    <div className="flex flex-wrap justify-end gap-0.5">
      <ActionButton
        icon={Eye}
        label="Ver"
        onClick={(event) => run(event, () => actions.onOpen(media.id))}
      />
      <ActionButton
        icon={Plus}
        label="Asignar"
        tone="primary"
        disabled={media.status !== 'available' || !actions.onAssign}
        onClick={(event) => run(event, () => actions.onAssign?.(media.id))}
      />
      <ActionButton
        icon={Pencil}
        label="Editar"
        disabled={media.status === 'retired' || !actions.onEdit}
        onClick={(event) => run(event, () => actions.onEdit?.(media))}
      />
      <ActionButton
        icon={RefreshCw}
        label="Reponer"
        tone="info"
        disabled={media.status === 'retired' || !actions.onReplace}
        onClick={(event) => run(event, () => actions.onReplace?.(media))}
      />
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
