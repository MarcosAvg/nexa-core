import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Plus, Ticket } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { ticketsKeys } from '@/lib/query-keys'
import { fetchTickets } from '../api/tickets-api'
import type { TicketPage, TicketSearch } from '../schemas'
import { TicketCreateDialog } from './ticket-create-dialog'
import { emptyTicketFilters, TicketsFilters } from './tickets-filters'
import { TicketsTable } from './tickets-table'

function hasTicketFilters(query: TicketSearch): boolean {
  return Boolean(query.status || query.type)
}

function TicketResults({
  data,
  query,
  onUpdate,
}: {
  data: TicketPage
  query: TicketSearch
  onUpdate: (patch: Partial<TicketSearch>) => void
}) {
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={Ticket}
        title="Sin tiquetes"
        description="No hay tiquetes que coincidan con los filtros."
        action={
          hasTicketFilters(query) ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => onUpdate(emptyTicketFilters)}
            >
              Limpiar filtros
            </Button>
          ) : undefined
        }
      />
    )
  }
  return (
    <>
      <TicketsTable items={data.items} />
      <PaginationControls
        page={query.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => onUpdate({ page })}
      />
    </>
  )
}

function TicketCreateOverlay({
  showCreate,
  query,
  onUpdate,
  onClose,
}: {
  showCreate: boolean
  query: TicketSearch
  onUpdate: (patch: Partial<TicketSearch>) => void
  onClose: () => void
}) {
  if (!showCreate && !query.create) return null
  const close = () => {
    onClose()
    if (
      query.create ||
      query.targetMediaId ||
      query.targetPersonId ||
      query.oldMediaId
    ) {
      onUpdate({
        create: '',
        targetMediaId: '',
        targetPersonId: '',
        oldMediaId: '',
      })
    }
  }
  return (
    <TicketCreateDialog
      initialType={query.create || 'modification'}
      initialTargetMediaId={query.targetMediaId || undefined}
      initialTargetPersonId={query.targetPersonId || undefined}
      initialOldMediaId={query.oldMediaId || undefined}
      onClose={close}
    />
  )
}

function TicketsHeader({
  canCreate,
  onCreate,
}: {
  canCreate: boolean
  onCreate: () => void
}) {
  return (
    <PageHeader
      title="Tiquetes"
      description="Solicitudes de alta, modificación, baja, bloqueo, falla y reposición."
      actions={
        canCreate ? (
          <Button type="button" className="min-h-11" onClick={onCreate}>
            <Plus aria-hidden="true" />
            Nuevo tiquete
          </Button>
        ) : undefined
      }
    />
  )
}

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
      <TicketsHeader
        canCreate={canCreate}
        onCreate={() => setShowCreate(true)}
      />
      <TicketsFilters query={query} onUpdate={onUpdate} />
      {ticketsQuery.error ? (
        <ErrorAlert
          error={ticketsQuery.error}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={() => void ticketsQuery.refetch()}
            >
              Reintentar
            </Button>
          }
        />
      ) : null}
      {ticketsQuery.isLoading ? <LoadingList /> : null}
      {data ? (
        <TicketResults data={data} query={query} onUpdate={onUpdate} />
      ) : null}
      <TicketCreateOverlay
        showCreate={showCreate}
        query={query}
        onUpdate={onUpdate}
        onClose={() => setShowCreate(false)}
      />
    </>
  )
}
