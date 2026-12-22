import { Link } from '@tanstack/react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  formatDateTime,
  ticketStatusLabels,
  ticketTypeLabels,
} from '../domain/labels'
import type { Ticket } from '../schemas'

function statusVariant(status: string) {
  if (status === 'resolved') return 'default'
  if (['rejected', 'cancelled'].includes(status)) return 'destructive'
  return 'outline'
}

function targetLabel(ticket: Ticket): string {
  if (ticket.type === 'creation') return 'Nuevo registro'
  return ticket.targetName ?? '—'
}

function TicketRow({ ticket }: { ticket: Ticket }) {
  return (
    <tr className="border-t">
      <td className="px-3 py-2 font-medium">
        {ticketTypeLabels[ticket.type] ?? ticket.type}
      </td>
      <td className="px-3 py-2">
        <Badge variant={statusVariant(ticket.status)}>
          {ticketStatusLabels[ticket.status] ?? ticket.status}
        </Badge>
      </td>
      <td className="px-3 py-2">{targetLabel(ticket)}</td>
      <td className="max-w-md px-3 py-2 text-muted-foreground">
        <span className="line-clamp-1">
          {ticket.description || 'Sin descripción'}
        </span>
      </td>
      <td className="px-3 py-2 text-xs text-muted-foreground">
        {formatDateTime(ticket.updatedAt)}
      </td>
      <td className="px-3 py-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/tiquetes/$id" params={{ id: ticket.id }}>
            Ver
          </Link>
        </Button>
      </td>
    </tr>
  )
}

export function TicketsTable({ items }: { items: Ticket[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Tipo</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            <th className="px-3 py-2 font-medium">Destino</th>
            <th className="px-3 py-2 font-medium">Descripción</th>
            <th className="px-3 py-2 font-medium">Actualizado</th>
            <th className="px-3 py-2 font-medium">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {items.map((ticket) => (
            <TicketRow key={ticket.id} ticket={ticket} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
