import { Link, useNavigate } from '@tanstack/react-router'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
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
import { TicketsCards } from './tickets-cards'

function TicketCell({ ticket }: { ticket: Ticket }) {
  return (
    <div className="max-w-72">
      <p className="font-medium">
        {ticketTypeLabels[ticket.type] ?? ticket.type}
      </p>
      <p className="hidden text-xs text-muted-foreground xl:line-clamp-1">
        {ticket.description || 'Sin descripción'}
      </p>
    </div>
  )
}

function TargetCell({ ticket }: { ticket: Ticket }) {
  const kind = ticketTargetKind(ticket)
  return (
    <div>
      <p className="font-medium">{ticketTargetLabel(ticket)}</p>
      {kind ? <p className="text-xs text-muted-foreground">{kind}</p> : null}
    </div>
  )
}

function StatusCell({ ticket }: { ticket: Ticket }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <StatusBadge tone={ticketStatusTone(ticket.status)}>
        {ticketStatusLabels[ticket.status] ?? ticket.status}
      </StatusBadge>
      <span className="text-xs whitespace-nowrap text-muted-foreground">
        {ticketStatusDetail(ticket)}
      </span>
    </div>
  )
}

function ClosureCell({ ticket }: { ticket: Ticket }) {
  const closure = ticketClosure(ticket)
  if (!closure) return <span className="text-muted-foreground">—</span>
  if (closure.kind === 'outcome') {
    return <span className="font-medium">{closure.text}</span>
  }
  return (
    <span
      className="line-clamp-2 max-w-[16rem] text-xs text-muted-foreground"
      title={closure.text}
    >
      {closure.text}
    </span>
  )
}

const columns: Array<DataTableColumn<Ticket>> = [
  {
    id: 'ticket',
    header: 'Tiquet',
    cell: (ticket) => <TicketCell ticket={ticket} />,
  },
  {
    id: 'target',
    header: 'Destino',
    cell: (ticket) => <TargetCell ticket={ticket} />,
  },
  {
    id: 'requester',
    header: 'Solicitante',
    hideBelow: 'xl',
    cell: (ticket) => ticket.requesterName,
  },
  {
    id: 'status',
    header: 'Estado',
    hint: 'Estado actual del flujo del tiquet.',
    cell: (ticket) => <StatusCell ticket={ticket} />,
  },
  {
    id: 'closure',
    header: 'Resultado / cierre',
    hideBelow: 'xl',
    hint: 'Resultado de resolución o motivo de pausa o rechazo.',
    cell: (ticket) => <ClosureCell ticket={ticket} />,
  },
  {
    id: 'actions',
    header: 'Acciones',
    align: 'right',
    cell: (ticket) => (
      <Button asChild variant="outline" size="sm">
        <Link to="/tiquets/$id" params={{ id: ticket.id }}>
          Ver
        </Link>
      </Button>
    ),
  },
]

export function TicketsTable({ items }: { items: Ticket[] }) {
  const navigate = useNavigate()
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(ticket) => ticket.id}
          columns={columns}
          onRowClick={(ticket) => {
            void navigate({ to: '/tiquets/$id', params: { id: ticket.id } })
          }}
        />
      </div>
      <div className="lg:hidden">
        <TicketsCards items={items} />
      </div>
    </>
  )
}
