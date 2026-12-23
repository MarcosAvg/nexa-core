import { Link } from '@tanstack/react-router'
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  MapPin,
  RefreshCw,
  RotateCcw,
  Settings,
  TriangleAlert,
} from 'lucide-react'
import { toast } from 'sonner'

import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import type { PersonMedia } from '@/features/personnel'
import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'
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
  if (action === 'program') {
    return (
      <IconButton
        label="Programar"
        icon={<Settings aria-hidden="true" />}
        tone="info"
        onClick={onProgram}
      />
    )
  }
  if (action === 'responsiva') {
    return (
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 gap-1.5 px-3 text-success hover:bg-success/10 hover:text-success"
        onClick={onResponsiva}
      >
        <FileText aria-hidden="true" />
        <span className="text-[10px] font-bold uppercase">Responsiva</span>
      </Button>
    )
  }
  return (
    <IconButton
      label="Marcar entregado"
      icon={<CheckCircle2 aria-hidden="true" />}
      tone="success"
      onClick={onDeliver}
    />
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

function PersonMediaActions({
  item,
  canManage,
  onResponsiva,
  onProgram,
  onDeliver,
  onReturn,
  onReplace,
}: {
  item: PersonMedia
  canManage: boolean
  onResponsiva: () => void
  onProgram: () => void
  onDeliver: () => void
  onReturn: () => void
  onReplace?: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-1 border-t border-border/60 bg-background/60 p-2">
      {canManage ? (
        <PersonMediaPrimary
          action={primaryPersonAction(item)}
          onResponsiva={onResponsiva}
          onProgram={onProgram}
          onDeliver={onDeliver}
        />
      ) : null}
      <Button
        asChild
        variant="ghost"
        size="icon"
        aria-label="Ver medio"
        title="Ver medio"
        className="size-11 border-transparent text-muted-foreground shadow-none hover:bg-muted hover:text-foreground"
      >
        <Link to="/medios/$id" params={{ id: item.id }}>
          <ExternalLink aria-hidden="true" />
        </Link>
      </Button>
      {onReplace ? (
        <IconButton
          label="Reponer"
          icon={<RefreshCw aria-hidden="true" />}
          tone="info"
          onClick={onReplace}
        />
      ) : null}
      {canManage ? (
        <IconButton
          label="Desvincular"
          icon={<RotateCcw aria-hidden="true" />}
          tone="destructive"
          onClick={onReturn}
        />
      ) : null}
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
  onReplace,
}: {
  item: PersonMedia
  nodeNames: Map<string, string>
  canManage: boolean
  onResponsiva: () => void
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
        canManage={canManage}
        onResponsiva={onResponsiva}
        onProgram={onProgram}
        onDeliver={onDeliver}
        onReturn={onReturn}
        onReplace={onReplace}
      />
    </article>
  )
}
