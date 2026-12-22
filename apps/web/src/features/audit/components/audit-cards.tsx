import { formatAuditDate } from '../domain/labels'
import type { AuditEvent } from '../schemas'
import {
  AuditActionBadge,
  AuditData,
  AuditReferences,
} from './audit-event-parts'

function AuditCard({ event }: { event: AuditEvent }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{event.entityType}</p>
          <p className="truncate font-mono text-xs text-muted-foreground">
            {event.entityId}
          </p>
        </div>
        <AuditActionBadge action={event.action} />
      </div>
      <div className="text-xs text-muted-foreground">
        <p>{formatAuditDate(event.createdAt)}</p>
        <p className="truncate font-mono">Actor: {event.actorId}</p>
      </div>
      <div className="flex flex-col gap-2">
        <AuditReferences event={event} />
        <AuditData data={event.data} />
      </div>
    </article>
  )
}

export function AuditCards({ items }: { items: AuditEvent[] }) {
  return (
    <div className="flex flex-col gap-3">
      {items.map((event) => (
        <AuditCard key={event.id} event={event} />
      ))}
    </div>
  )
}
