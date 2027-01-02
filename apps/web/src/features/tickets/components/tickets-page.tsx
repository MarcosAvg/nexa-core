import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Ticket, Upload } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'

import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
} from '@/features/structure'
import { structureKeys, ticketsKeys } from '@/lib/query-keys'
import { fetchTickets } from '../api/tickets-api'
import type { TicketPage, TicketSearch } from '../schemas'
import { emptyTicketFilters, TicketsFilters } from './tickets-filters'
import { TicketsTable } from './tickets-table'

const TicketImportModal = lazy(() =>
  import('./ticket-import-modal').then((module) => ({
    default: module.TicketImportModal,
  })),
)

function hasTicketFilters(query: TicketSearch): boolean {
  return Boolean(
    query.status.length ||
    query.type.length ||
    query.attending ||
    query.requested ||
    query.search ||
    query.organizationalUnitId.length ||
    query.buildingId.length ||
    query.baseFloorId.length,
  )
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
        title="Sin tiquets"
        description="No hay tiquets que coincidan con los filtros."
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

export function TicketsHeader({
  canImport,
  onImport,
}: {
  canImport: boolean
  onImport: () => void
}) {
  return (
    <PageHeader
      title="Tiquets"
      description="Solicitudes de alta, modificación, baja, bloqueo, falla y reposición."
      actions={
        canImport ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onImport}
          >
            <Upload aria-hidden="true" />
            Importar tiquets
          </Button>
        ) : undefined
      }
    />
  )
}

function useTicketFilterOptions() {
  const unitsQuery = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  const nodesQuery = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  return {
    units: unitsQuery.data ?? [],
    nodes: nodesQuery.data ?? [],
  }
}

export function TicketsPage({
  query,
  onUpdate,
}: {
  query: TicketSearch
  onUpdate: (patch: Partial<TicketSearch>) => void
}) {
  const auth = useAuth()
  const [importOpen, setImportOpen] = useState(false)
  const ticketsQuery = useQuery({
    queryKey: ticketsKeys.list(JSON.stringify(query)),
    queryFn: () => fetchTickets(query),
    placeholderData: keepPreviousData,
  })
  const { units, nodes } = useTicketFilterOptions()
  const data = ticketsQuery.data
  return (
    <>
      <TicketsHeader
        canImport={auth.can('tickets.create')}
        onImport={() => setImportOpen(true)}
      />
      <TicketsFilters
        query={query}
        units={units}
        nodes={nodes}
        onUpdate={onUpdate}
      />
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
      {importOpen ? (
        <Suspense fallback={null}>
          <TicketImportModal open onClose={() => setImportOpen(false)} />
        </Suspense>
      ) : null}
    </>
  )
}
