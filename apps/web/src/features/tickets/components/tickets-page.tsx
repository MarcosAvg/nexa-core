import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { ticketsKeys } from '@/lib/query-keys'
import { fetchTickets } from '../api/tickets-api'
import type { TicketSearch } from '../schemas'
import { TicketCreateDialog } from './ticket-create-dialog'
import { TicketsFilters } from './tickets-filters'
import { TicketsTable } from './tickets-table'

export function TicketsPage({
  query,
  onUpdate,
}: {
  query: TicketSearch
  onUpdate: (patch: Partial<TicketSearch>) => void
}) {
  const canCreate = useAuth().can('tickets.create')
  const [showCreate, setShowCreate] = useState(false)
  const ticketsQuery = useQuery({
    queryKey: ticketsKeys.list(JSON.stringify(query)),
    queryFn: () => fetchTickets(query),
    placeholderData: keepPreviousData,
  })
  const data = ticketsQuery.data
  return (
    <>
      <PageHeader
        title="Tiquetes"
        description="Solicitudes de alta, modificación, baja, bloqueo, falla y reposición."
        actions={
          canCreate ? (
            <Button type="button" onClick={() => setShowCreate(true)}>
              <Plus aria-hidden="true" />
              Nuevo tiquete
            </Button>
          ) : undefined
        }
      />
      <TicketsFilters query={query} onUpdate={onUpdate} />
      {ticketsQuery.error ? <ErrorAlert error={ticketsQuery.error} /> : null}
      {ticketsQuery.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Cargando tiquetes…
        </p>
      ) : null}
      {data ? (
        <>
          {data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay tiquetes que coincidan con los filtros.
            </p>
          ) : (
            <TicketsTable items={data.items} />
          )}
          <PaginationControls
            page={query.page}
            pageSize={data.pageSize}
            total={data.total}
            onPageChange={(page) => onUpdate({ page })}
          />
        </>
      ) : null}
      {showCreate ? (
        <TicketCreateDialog onClose={() => setShowCreate(false)} />
      ) : null}
    </>
  )
}
