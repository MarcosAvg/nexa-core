import { Link } from '@tanstack/react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { mediaStatusLabels } from '../domain/labels'
import type { Media } from '../schemas'

function MediaRow({ media }: { media: Media }) {
  return (
    <tr className="border-t">
      <td className="px-3 py-2 font-medium">
        {media.identifier ?? 'Sin folio'}
      </td>
      <td className="px-3 py-2 text-muted-foreground">{media.mediaTypeName}</td>
      <td className="px-3 py-2">{media.permissionNodeIds.length} nodos</td>
      <td className="px-3 py-2">
        <Badge variant={media.status === 'delivered' ? 'default' : 'outline'}>
          {mediaStatusLabels[media.status] ?? media.status}
        </Badge>
      </td>
      <td className="px-3 py-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/medios/$id" params={{ id: media.id }}>
            Ver
          </Link>
        </Button>
      </td>
    </tr>
  )
}

export function MediaTable({ items }: { items: Media[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Folio</th>
            <th className="px-3 py-2 font-medium">Tipo</th>
            <th className="px-3 py-2 font-medium">Permisos</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            <th className="px-3 py-2 font-medium">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {items.map((media) => (
            <MediaRow key={media.id} media={media} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
