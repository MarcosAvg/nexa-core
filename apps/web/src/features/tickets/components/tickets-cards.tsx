import { Link } from '@tanstack/react-router'

import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { ticketStatusLabels, ticketTypeLabels } from '../domain/labels'
import {
  ticketClosure,
  ticketStatusDetail,
  ticketTargetKind,
  ticketTargetLabel,
} from '../domain/ticket-list'
import { ticketStatusTone } from '../domain/tone'
import type { Ticket } from '../schemas'

function TicketCardMeta({ ticket }: { ticket: Ticket }) {
  const kind = ticketTargetKind(ticket)
  const closure = ticketClosure(ticket)
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
      <div>
        <dt className="text-xs text-muted-foreground">Destino</dt>
        <dd className="mt-0.5 text-sm">
          <span className="block font-medium break-words">
            {ticketTargetLabel(ticket)}
          </span>
          {kind ? (
            <span className="block text-xs text-muted-foreground">{kind}</span>
          ) : null}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">Solicitante</dt>
        <dd className="mt-0.5 text-sm font-medium break-words">
          {ticket.requesterName}
        </dd>
      </div>
      {closure ? (
        <div className="col-span-2">
          <dt className="text-xs text-muted-foreground">Resultado / cierre</dt>
          <dd
            className={
              closure.kind === 'outcome'
                ? 'mt-0.5 text-sm font-medium'
                : 'mt-0.5 text-xs text-muted-foreground'
            }
          >
            {closure.text}
          </dd>
        </div>
      ) : null}
    </dl>
  )
}

function TicketCard({ ticket }: { ticket: Ticket }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium">
          {ticketTypeLabels[ticket.type] ?? ticket.type}
        </p>
        <StatusBadge
          tone={ticketStatusTone(ticket.status)}
          className="shrink-0"
        >
          {ticketStatusLabels[ticket.status] ?? ticket.status}
        </StatusBadge>
      </div>
      <p className="line-clamp-2 text-sm text-muted-foreground">
        {ticket.description || 'Sin descripción'}
      </p>
      <TicketCardMeta ticket={ticket} />
      <p className="text-xs text-muted-foreground">
        {ticketStatusDetail(ticket)}
      </p>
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
