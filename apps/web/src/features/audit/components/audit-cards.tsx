import type { AuditEvent } from '../schemas'
import {
  AuditActionBadge,
  AuditActor,
  AuditDate,
  AuditDetails,
  AuditModule,
  AuditReferences,
} from './audit-event-parts'
import { auditEntityPhrase } from '../domain/presentation'

function AuditCard({ event }: { event: AuditEvent }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <AuditDate event={event} />
          <AuditModule event={event} />
        </div>
        <AuditActionBadge action={event.action} />
      </div>
      <p className="font-medium">{auditEntityPhrase(event)}</p>
      <div>
        <p className="text-xs text-muted-foreground">Realizado por</p>
        <AuditActor event={event} />
      </div>
      <div className="flex flex-col gap-2">
        <AuditReferences event={event} />
        <AuditDetails event={event} />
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
