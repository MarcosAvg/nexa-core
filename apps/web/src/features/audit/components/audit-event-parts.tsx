import { Link } from '@tanstack/react-router'

import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { auditActionTone } from '../domain/action-tone'
import { auditActionLabel } from '../domain/labels'
import type { AuditEvent } from '../schemas'

export function AuditActionBadge({ action }: { action: string }) {
  return (
    <StatusBadge tone={auditActionTone(action)}>
      {auditActionLabel(action)}
    </StatusBadge>
  )
}

export function AuditReferences({ event }: { event: AuditEvent }) {
  return (
    <div className="flex flex-col items-start gap-1">
      {event.ticketId ? (
        <Button
          asChild
          variant="link"
          size="sm"
          className="min-h-11 justify-start px-0 lg:min-h-0"
        >
          <Link to="/tiquetes/$id" params={{ id: event.ticketId }}>
            Ver tiquete
          </Link>
        </Button>
      ) : null}
      {event.inventoryActionId ? (
        <span className="font-mono text-xs text-muted-foreground">
          Acción {event.inventoryActionId}
        </span>
      ) : null}
      {!event.ticketId && !event.inventoryActionId ? (
        <span className="text-muted-foreground">—</span>
      ) : null}
    </div>
  )
}

export function AuditData({ data }: { data: Record<string, unknown> }) {
  if (Object.keys(data).length === 0) {
    return <span className="text-muted-foreground">—</span>
  }
  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-xs text-muted-foreground lg:min-h-0">
        Ver datos
      </summary>
      <pre className="mt-1 max-w-xs overflow-x-auto rounded-lg border bg-muted/40 p-2 text-xs">
        {JSON.stringify(data, null, 2)}
      </pre>
    </details>
  )
}
