import { Copy, MapPin, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'

import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import type { SignedDocument } from '@/features/documents'
import type { PersonMedia } from '@/features/personnel'
import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'
import { mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import { PersonMediaActions } from './person-media-row-actions'

function MediaAccess({
  item,
  nodeNames,
}: {
  item: PersonMedia
  nodeNames: Map<string, string>
}) {
  if (item.accessNodeIds.length === 0) {
    return (
      <p className="flex items-start gap-1.5 text-xs text-warning-foreground">
        <TriangleAlert
          aria-hidden="true"
          className="mt-0.5 size-3.5 shrink-0"
        />
        No otorga accesos con el perfil actual.
      </p>
    )
  }
  let label = 'Al entregar habilitará'
  if (item.status === 'delivered') label = 'Accesos efectivos'
  else if (item.status === 'blocked') label = 'Al desbloquear habilitará'
  const nodes = item.accessNodeIds
    .map((id) => nodeNames.get(id) ?? 'Ubicación')
    .join(', ')
  return (
    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
      <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span>
        <span className="font-medium text-foreground/80">{label}:</span> {nodes}
      </span>
    </p>
  )
}

function FolioButton({ identifier }: { identifier: string | null }) {
  if (!identifier) {
    return (
      <span className="text-sm font-medium text-muted-foreground">
        Sin folio
      </span>
    )
  }
  const copy = () => {
    void navigator.clipboard
      .writeText(identifier)
      .then(() => toast.success('Folio copiado'))
      .catch(() => toast.error('No se pudo copiar el folio'))
  }
  return (
    <button
      type="button"
      title={`Copiar folio: ${identifier}`}
      className="group inline-flex min-h-11 items-center gap-1.5 text-left text-base font-bold text-foreground transition-colors hover:text-primary"
      onClick={copy}
    >
      <span>{identifier}</span>
      <Copy
        aria-hidden="true"
        className="size-3.5 opacity-50 transition-opacity group-hover:opacity-100"
      />
    </button>
  )
}

function PersonMediaStates({ item }: { item: PersonMedia }) {
  const chips: Array<{
    key: string
    tone: 'success' | 'warning'
    label: string
  }> = []
  if (item.requiresProgramming) {
    chips.push({
      key: 'programming',
      tone: item.programmedAt ? 'success' : 'warning',
      label: item.programmedAt ? 'Programada' : 'Sin programar',
    })
  }
  if (item.requiresResponsiva) {
    chips.push({
      key: 'responsiva',
      tone: item.deliveredAt ? 'success' : 'warning',
      label: item.deliveredAt
        ? 'Responsiva registrada'
        : 'Responsiva pendiente',
    })
  }
  if (chips.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((chip) => (
        <StatusBadge
          key={chip.key}
          tone={chip.tone}
          className="px-2 py-0 text-[11px]"
        >
          {chip.label}
        </StatusBadge>
      ))}
    </div>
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
    <div className="flex flex-col gap-2 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <MediaTypeLabel
              name={item.mediaTypeName}
              color={item.mediaTypeColor}
              variant="badge"
            />
            <FolioButton identifier={item.identifier} />
          </div>
          <PersonMediaStates item={item} />
        </div>
        <StatusBadge tone={mediaStatusTone(item.status)}>
          {mediaStatusLabels[item.status] ?? item.status}
        </StatusBadge>
      </div>
      <MediaAccess item={item} nodeNames={nodeNames} />
    </div>
  )
}

export function PersonMediaItem({
  item,
  document,
  nodeNames,
  canManage,
  onResponsiva,
  onViewResponsiva,
  onProgram,
  onDeliver,
  onReturn,
  onReplace,
}: {
  item: PersonMedia
  document?: SignedDocument
  nodeNames: Map<string, string>
  canManage: boolean
  onResponsiva: () => void
  onViewResponsiva: (document: SignedDocument) => void
  onProgram: () => void
  onDeliver: () => void
  onReturn: () => void
  onReplace?: () => void
}) {
  const color = getMediaColor(item.mediaTypeColor)
  return (
    <article
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border shadow-sm',
        color.subtle,
      )}
    >
      <PersonMediaHeader item={item} nodeNames={nodeNames} />
      <PersonMediaActions
        item={item}
        document={document}
        canManage={canManage}
        onResponsiva={onResponsiva}
        onViewResponsiva={onViewResponsiva}
        onProgram={onProgram}
        onDeliver={onDeliver}
        onReturn={onReturn}
        onReplace={onReplace}
      />
    </article>
  )
}
