import { Link } from '@tanstack/react-router'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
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
import { TicketsCards } from './tickets-cards'

function targetLabel(ticket: Ticket): string {
  if (ticket.type === 'creation') return 'Nuevo registro'
  return ticket.targetName ?? '—'
}

const columns: Array<DataTableColumn<Ticket>> = [
  {
    id: 'type',
    header: 'Tipo',
    cell: (ticket) => (
      <span className="font-medium">
        {ticketTypeLabels[ticket.type] ?? ticket.type}
      </span>
    ),
  },
  {
    id: 'status',
    header: 'Estado',
    hint: 'Estado actual del flujo del tiquet.',
    cell: (ticket) => {
      const age = ticketAge(ticket)
      return (
        <div className="flex flex-col gap-1">
          <StatusBadge tone={ticketStatusTone(ticket.status)}>
            {ticketStatusLabels[ticket.status] ?? ticket.status}
          </StatusBadge>
          {age ? (
            <span className="text-[11px] text-muted-foreground">{age}</span>
          ) : null}
        </div>
      )
    },
  },
  {
    id: 'target',
    header: 'Destino',
    hideBelow: 'xl',
    cell: targetLabel,
  },
  {
    id: 'description',
    header: 'Descripción',
    hideBelow: '2xl',
    cell: (ticket) => (
      <span className="line-clamp-1 text-muted-foreground">
        {ticket.description || 'Sin descripción'}
      </span>
    ),
  },
  {
    id: 'updated',
    header: 'Actualizado',
    hideBelow: 'xl',
    cell: (ticket) => (
      <span className="text-xs text-muted-foreground">
        {formatDateTime(ticket.updatedAt)}
      </span>
    ),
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
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(ticket) => ticket.id}
          columns={columns}
        />
      </div>
      <div className="lg:hidden">
        <TicketsCards items={items} />
      </div>
    </>
  )
}
