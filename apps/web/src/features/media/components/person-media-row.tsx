import { Link } from '@tanstack/react-router'

import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import type { PersonMedia } from '@/features/personnel'
import { mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'

function MediaAccess({
  item,
  nodeNames,
}: {
  item: PersonMedia
  nodeNames: Map<string, string>
}) {
  if (item.accessNodeIds.length === 0) {
    return (
      <p className="text-xs text-warning-foreground">
        No otorga accesos con el perfil actual.
      </p>
    )
  }
  let label = 'Al entregar habilitará'
  if (item.status === 'delivered') label = 'Accesos efectivos'
  else if (item.status === 'blocked') label = 'Al desbloquear habilitará'
  return (
    <p className="text-xs text-muted-foreground">
      {label}:{' '}
      {item.accessNodeIds
        .map((id) => nodeNames.get(id) ?? 'Ubicación')
        .join(', ')}
    </p>
  )
}

function primaryPersonAction(item: PersonMedia) {
  if (item.deliveredAt !== null) return null
  if (item.requiresProgramming && item.programmedAt === null) return 'program'
  return item.requiresResponsiva ? 'responsiva' : 'deliver'
}

function PersonMediaPrimary({
  action,
  onResponsiva,
  onProgram,
  onDeliver,
}: {
  action: ReturnType<typeof primaryPersonAction>
  onResponsiva: () => void
  onProgram: () => void
  onDeliver: () => void
}) {
  if (action === null) return null
  const label =
    action === 'program'
      ? 'Registrar programación'
      : action === 'responsiva'
        ? 'Registrar responsiva'
        : 'Marcar entregado'
  const run =
    action === 'program'
      ? onProgram
      : action === 'responsiva'
        ? onResponsiva
        : onDeliver
  return (
    <Button type="button" className="min-h-11" onClick={run}>
      {label}
    </Button>
  )
}

function PersonMediaHeader({
  item,
  nodeNames,
}: {
  item: PersonMedia
  nodeNames: Map<string, string>
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <p className="flex flex-wrap items-center gap-1 font-medium">
          <span>{item.identifier ?? 'Sin folio'} ·</span>
          <MediaTypeLabel
            name={item.mediaTypeName}
            color={item.mediaTypeColor}
            variant="badge"
          />
        </p>
        <MediaAccess item={item} nodeNames={nodeNames} />
      </div>
      <StatusBadge tone={mediaStatusTone(item.status)}>
        {mediaStatusLabels[item.status] ?? item.status}
      </StatusBadge>
    </div>
  )
}

export function PersonMediaItem({
  item,
  nodeNames,
  canManage,
  onResponsiva,
  onProgram,
  onDeliver,
  onReturn,
}: {
  item: PersonMedia
  nodeNames: Map<string, string>
  canManage: boolean
  onResponsiva: () => void
  onProgram: () => void
  onDeliver: () => void
  onReturn: () => void
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border p-3">
      <PersonMediaHeader item={item} nodeNames={nodeNames} />
      <div className="flex flex-wrap gap-2">
        {canManage ? (
          <PersonMediaPrimary
            action={primaryPersonAction(item)}
            onResponsiva={onResponsiva}
            onProgram={onProgram}
            onDeliver={onDeliver}
          />
        ) : null}
        <Button asChild variant="outline" className="min-h-11">
          <Link to="/medios/$id" params={{ id: item.id }}>
            Ver medio
          </Link>
        </Button>
        {canManage ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            onClick={onReturn}
          >
            Devolver
          </Button>
        ) : null}
      </div>
    </div>
  )
}
