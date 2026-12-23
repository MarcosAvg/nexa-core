import { Link } from '@tanstack/react-router'

import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import {
  formatDateTime,
  ticketStatusLabels,
  ticketTypeLabels,
} from '../domain/labels'
import { ticketAge } from '../domain/age'
import { ticketStatusTone } from '../domain/tone'
import type { Ticket } from '../schemas'

function targetLabel(ticket: Ticket): string {
  if (ticket.type === 'creation') return 'Nuevo registro'
  return ticket.targetName ?? '—'
}

function TicketCard({ ticket }: { ticket: Ticket }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">
            {ticketTypeLabels[ticket.type] ?? ticket.type}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {targetLabel(ticket)}
          </p>
        </div>
        <StatusBadge tone={ticketStatusTone(ticket.status)}>
          {ticketStatusLabels[ticket.status] ?? ticket.status}
        </StatusBadge>
      </div>
      <p className="line-clamp-2 text-sm text-muted-foreground">
        {ticket.description || 'Sin descripción'}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Actualizado {formatDateTime(ticket.updatedAt)}</span>
        {ticketAge(ticket) ? <span>{ticketAge(ticket)}</span> : null}
      </div>
      <Button asChild variant="outline" className="min-h-11 w-full">
        <Link to="/tiquets/$id" params={{ id: ticket.id }}>
          Ver
        </Link>
      </Button>
    </article>
  )
}

export function TicketsCards({ items }: { items: Ticket[] }) {
  return (
    <div className="flex flex-col gap-3">
      {items.map((ticket) => (
        <TicketCard key={ticket.id} ticket={ticket} />
      ))}
    </div>
  )
}
