import { Link } from '@tanstack/react-router'

import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import type { Media } from '../schemas'

function MediaCard({ media }: { media: Media }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{media.identifier ?? 'Sin folio'}</p>
          <p className="text-xs text-muted-foreground">{media.mediaTypeName}</p>
        </div>
        <StatusBadge tone={mediaStatusTone(media.status)}>
          {mediaStatusLabels[media.status] ?? media.status}
        </StatusBadge>
      </div>
      <p className="text-xs text-muted-foreground">
        {media.assignedPersonName
          ? `Asignado a ${media.assignedPersonName}`
          : 'Sin persona asignada'}{' '}
        · tipo habilitado en {media.typeAccessNodeIds.length} ubicaciones
      </p>
      <Button asChild variant="outline" className="min-h-11 w-full">
        <Link to="/medios/$id" params={{ id: media.id }}>
          Ver
        </Link>
      </Button>
    </article>
  )
}

export function MediaCards({ items }: { items: Media[] }) {
  return (
    <div className="flex flex-col gap-3">
      {items.map((media) => (
        <MediaCard key={media.id} media={media} />
      ))}
    </div>
  )
}
