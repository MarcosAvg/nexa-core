import { Eye, Pencil, Plus, RefreshCw } from 'lucide-react'

import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import { IconButton } from '@/components/ui/icon-button'
import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'
import { mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import type { Media } from '../schemas'

function MediaCardActions({
  media,
  onOpen,
  onAssign,
  onEdit,
  onReplace,
}: {
  media: Media
  onOpen: (id: string) => void
  onAssign?: (id: string) => void
  onEdit?: (media: Media) => void
  onReplace?: (media: Media) => void
}) {
  const canAssign = media.status === 'available' && Boolean(onAssign)
  const canEdit = media.status !== 'retired' && Boolean(onEdit)
  const canReplace = media.status !== 'retired' && Boolean(onReplace)
  return (
    <div className="flex flex-wrap items-center gap-1">
      <IconButton
        icon={<Eye aria-hidden="true" />}
        label="Ver"
        onClick={() => onOpen(media.id)}
      />
      <IconButton
        icon={<Plus aria-hidden="true" />}
        label="Asignar"
        tone="primary"
        disabled={!canAssign}
        onClick={() => onAssign?.(media.id)}
      />
      <IconButton
        icon={<Pencil aria-hidden="true" />}
        label="Editar"
        disabled={!canEdit}
        onClick={() => onEdit?.(media)}
      />
      <IconButton
        icon={<RefreshCw aria-hidden="true" />}
        label="Reponer"
        tone="info"
        disabled={!canReplace}
        onClick={() => onReplace?.(media)}
      />
    </div>
  )
}

function MediaCard({
  media,
  onOpen,
  onAssign,
  onEdit,
  onReplace,
}: {
  media: Media
  onOpen: (id: string) => void
  onAssign?: (id: string) => void
  onEdit?: (media: Media) => void
  onReplace?: (media: Media) => void
}) {
  const color = getMediaColor(media.mediaTypeColor)
  return (
    <article
      className={cn('flex flex-col gap-3 rounded-xl border p-4', color.surface)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{media.identifier ?? 'Sin folio'}</p>
          <MediaTypeLabel
            name={media.mediaTypeName}
            color={media.mediaTypeColor}
            variant="badge"
          />
        </div>
        <StatusBadge tone={mediaStatusTone(media.status)}>
          {mediaStatusLabels[media.status] ?? media.status}
        </StatusBadge>
      </div>
      <p className="text-xs text-muted-foreground">
        {media.assignedPersonName
          ? `Asignado a ${media.assignedPersonName}`
          : 'Sin persona asignada'}{' '}
        · tipo aplica en {media.typeBuildingIds.length} edificios
      </p>
      <MediaCardActions
        media={media}
        onOpen={onOpen}
        onAssign={onAssign}
        onEdit={onEdit}
        onReplace={onReplace}
      />
    </article>
  )
}

export function MediaCards({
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
  return (
    <div className="flex flex-col gap-3">
      {items.map((media) => (
        <MediaCard
          key={media.id}
          media={media}
          onOpen={onOpen}
          onAssign={onAssign}
          onEdit={onEdit}
          onReplace={onReplace}
        />
      ))}
    </div>
  )
}
