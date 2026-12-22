import { Link } from '@tanstack/react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { auditActionLabel, formatAuditDate } from '../domain/labels'
import type { AuditEvent } from '../schemas'

function AuditReferences({ event }: { event: AuditEvent }) {
  return (
    <div className="flex flex-col gap-1">
      {event.ticketId ? (
        <Button asChild variant="link" size="sm" className="justify-start px-0">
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

function AuditData({ data }: { data: Record<string, unknown> }) {
  if (Object.keys(data).length === 0) {
    return <span className="text-muted-foreground">—</span>
  }
  return (
    <details>
      <summary className="cursor-pointer text-xs text-muted-foreground">
        Ver datos
      </summary>
      <pre className="mt-1 max-w-xs overflow-x-auto rounded-lg border bg-muted/40 p-2 text-xs">
        {JSON.stringify(data, null, 2)}
      </pre>
    </details>
  )
}

function AuditRow({ event }: { event: AuditEvent }) {
  return (
    <tr className="border-t align-top">
      <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">
        {formatAuditDate(event.createdAt)}
      </td>
      <td className="px-3 py-2 font-mono text-xs">{event.actorId}</td>
      <td className="px-3 py-2">
        <p className="font-medium">{event.entityType}</p>
        <p className="font-mono text-xs text-muted-foreground">
          {event.entityId}
        </p>
      </td>
      <td className="px-3 py-2">
        <Badge variant="outline">{auditActionLabel(event.action)}</Badge>
      </td>
      <td className="px-3 py-2">
        <AuditReferences event={event} />
      </td>
      <td className="px-3 py-2">
        <AuditData data={event.data} />
      </td>
    </tr>
  )
}

export function AuditTable({ items }: { items: AuditEvent[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Fecha</th>
            <th className="px-3 py-2 font-medium">Actor</th>
            <th className="px-3 py-2 font-medium">Entidad</th>
            <th className="px-3 py-2 font-medium">Acción</th>
            <th className="px-3 py-2 font-medium">Referencia</th>
            <th className="px-3 py-2 font-medium">Datos</th>
          </tr>
        </thead>
        <tbody>
          {items.map((event) => (
            <AuditRow key={event.id} event={event} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
