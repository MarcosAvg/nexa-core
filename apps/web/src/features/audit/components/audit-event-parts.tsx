import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { mediaSearchSchema } from '@/features/media'
import { personnelSearchSchema } from '@/features/personnel'
import { auditActionTone } from '../domain/action-tone'
import { auditActionLabel, formatAuditDate } from '../domain/labels'
import {
  auditActorName,
  auditDetails,
  auditEntityLabel,
  auditEntityPhrase,
} from '../domain/presentation'
import type { AuditEvent } from '../schemas'

const emptyPersonnelSearch = personnelSearchSchema.parse({})
const emptyMediaSearch = mediaSearchSchema.parse({})

export function AuditActionBadge({ action }: { action: string }) {
  return (
    <StatusBadge tone={auditActionTone(action)}>
      {auditActionLabel(action)}
    </StatusBadge>
  )
}

export function AuditActivity({ event }: { event: AuditEvent }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <AuditActionBadge action={event.action} />
      <span className="text-sm">{auditEntityPhrase(event)}</span>
    </div>
  )
}

export function AuditActor({ event }: { event: AuditEvent }) {
  const name = auditActorName(event)
  const email =
    event.actorEmail && event.actorEmail !== name ? event.actorEmail : null
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-medium">{name}</p>
      {email ? (
        <p className="truncate text-xs text-muted-foreground">{email}</p>
      ) : null}
    </div>
  )
}

export function AuditModule({ event }: { event: AuditEvent }) {
  return (
    <p className="text-xs text-muted-foreground">
      {auditEntityLabel(event.entityType)}
    </p>
  )
}

export function AuditDate({ event }: { event: AuditEvent }) {
  return (
    <span className="whitespace-nowrap text-xs text-muted-foreground">
      {formatAuditDate(event.createdAt)}
    </span>
  )
}

const linkClass = 'min-h-11 justify-start px-0 lg:min-h-0'

function TicketReference({ id }: { id: string }) {
  return (
    <Button asChild variant="link" size="sm" className={linkClass}>
      <Link to="/tiquets/$id" params={{ id }}>
        Ver tiquet
      </Link>
    </Button>
  )
}

function PersonReference({ id }: { id: string }) {
  return (
    <Button asChild variant="link" size="sm" className={linkClass}>
      <Link to="/personal" search={{ ...emptyPersonnelSearch, detailId: id }}>
        Ver persona
      </Link>
    </Button>
  )
}

function MediaReference({ id }: { id: string }) {
  return (
    <Button asChild variant="link" size="sm" className={linkClass}>
      <Link to="/medios" search={{ ...emptyMediaSearch, detailId: id }}>
        Ver medio
      </Link>
    </Button>
  )
}

export function AuditReferences({ event }: { event: AuditEvent }) {
  const items: Array<{ key: string; node: ReactNode }> = []
  if (event.ticketId) {
    items.push({ key: 'ticket', node: <TicketReference id={event.ticketId} /> })
  }
  if (event.entityType === 'personnel') {
    items.push({
      key: 'person',
      node: <PersonReference id={event.entityId} />,
    })
  }
  if (event.entityType === 'access_media') {
    items.push({
      key: 'media',
      node: <MediaReference id={event.entityId} />,
    })
  }
  if (items.length === 0) {
    return <span className="text-muted-foreground">—</span>
  }
  return (
    <div className="flex flex-col items-start gap-1">
      {items.map((item) => (
        <span key={item.key}>{item.node}</span>
      ))}
    </div>
  )
}

function TechnicalData({ event }: { event: AuditEvent }) {
  return (
    <details className="mt-2">
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-xs text-muted-foreground lg:min-h-0">
        Datos técnicos
      </summary>
      <div className="mt-1 flex max-w-sm flex-col gap-1 rounded-lg border bg-muted/40 p-2 text-xs">
        <p>
          <span className="text-muted-foreground">Actor:</span>{' '}
          <code>{event.actorId}</code>
        </p>
        <p>
          <span className="text-muted-foreground">Registro:</span>{' '}
          <code>
            {event.entityType} · {event.entityId}
          </code>
        </p>
        <pre className="overflow-x-auto">
          {JSON.stringify(event.data, null, 2)}
        </pre>
      </div>
    </details>
  )
}

export function AuditDetails({ event }: { event: AuditEvent }) {
  const details = auditDetails(event)
  const hasData = Object.keys(event.data).length > 0
  if (details.length === 0) {
    return hasData ? (
      <TechnicalData event={event} />
    ) : (
      <span className="text-muted-foreground">—</span>
    )
  }
  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-xs text-muted-foreground lg:min-h-0">
        Ver detalles ({details.length})
      </summary>
      <div className="mt-1 flex max-w-sm flex-col gap-1 rounded-lg border bg-muted/40 p-2 text-xs">
        <dl className="flex flex-col gap-1">
          {details.map((detail) => (
            <div key={detail.label} className="flex flex-wrap gap-x-1">
              <dt className="text-muted-foreground">{detail.label}:</dt>
              <dd>{detail.value}</dd>
            </div>
          ))}
        </dl>
        <TechnicalData event={event} />
      </div>
    </details>
  )
}
