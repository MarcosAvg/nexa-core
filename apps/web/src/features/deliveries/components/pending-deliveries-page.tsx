import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ClipboardList } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import { LoadingList } from '@/components/shared/loading-list'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { RetryAlert } from '@/components/shared/retry-alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { useAuth } from '@/features/auth'
import { assignmentOriginLabels, fetchMediaTypes } from '@/features/media'
import { deliveriesKeys, mediaKeys } from '@/lib/query-keys'
import { fetchPendingDeliveries } from '../api/deliveries-api'
import type { DeliverySearch, PendingDeliveriesPage } from '../schemas'
import { PendingDeliveryPersonCard } from './pending-delivery-person-card'

const emptyFilters: Partial<DeliverySearch> = {
  page: 1,
  search: '',
  mediaTypeId: '',
  origin: '',
}

function usePendingDeliveries(query: DeliverySearch) {
  const canCatalogs = useAuth().can('catalogs.view')
  const pendingQuery = useQuery({
    queryKey: deliveriesKeys.pending(JSON.stringify(query)),
    queryFn: () => fetchPendingDeliveries(query),
    placeholderData: keepPreviousData,
  })
  const typesQuery = useQuery({
    queryKey: mediaKeys.types,
    queryFn: fetchMediaTypes,
    enabled: canCatalogs,
  })
  return {
    pendingQuery,
    types: typesQuery.data ?? [],
    error: pendingQuery.error ?? typesQuery.error,
    refetch: () => {
      void pendingQuery.refetch()
      void typesQuery.refetch()
    },
  }
}

function DeliveryFilters({
  query,
  types,
  onUpdate,
}: {
  query: DeliverySearch
  types: Array<{ id: string; name: string }>
  onUpdate: (patch: Partial<DeliverySearch>) => void
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <Input
        type="search"
        aria-label="Buscar personas o folios pendientes"
        placeholder="Buscar persona o folio…"
        value={query.search}
        className="min-w-56 flex-1"
        onChange={(event) => onUpdate({ search: event.target.value, page: 1 })}
      />
      <div className="w-full sm:w-52">
        <Select
          aria-label="Tipo de movimiento"
          value={query.origin}
          onChange={(event) =>
            onUpdate({
              origin: event.target.value as DeliverySearch['origin'],
              page: 1,
            })
          }
        >
          <option value="">Todos los movimientos</option>
          {Object.entries(assignmentOriginLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      {types.length > 0 ? (
        <div className="w-full sm:w-52">
          <Select
            aria-label="Tipo de medio"
            value={query.mediaTypeId}
            onChange={(event) =>
              onUpdate({ mediaTypeId: event.target.value, page: 1 })
            }
          >
            <option value="">Todos los tipos</option>
            {types.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
    </div>
  )
}

function hasFilters(query: DeliverySearch) {
  return Boolean(query.search || query.origin || query.mediaTypeId)
}

function DeliveryResults({
  data,
  query,
  onUpdate,
  onOpenPerson,
  onOpenMedia,
}: {
  data: PendingDeliveriesPage
  query: DeliverySearch
  onUpdate: (patch: Partial<DeliverySearch>) => void
  onOpenPerson?: (personId: string) => void
  onOpenMedia?: (mediaId: string) => void
}) {
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Sin personas por entregar"
        description="No hay personas con medios asignados pendientes de entrega con estos filtros."
        action={
          hasFilters(query) ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => onUpdate(emptyFilters)}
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
      <div className="flex flex-col gap-3">
        {data.items.map((person) => (
          <PendingDeliveryPersonCard
            key={person.personId}
            person={person}
            onOpenPerson={onOpenPerson}
            onOpenMedia={onOpenMedia}
          />
        ))}
      </div>
      <PaginationControls
        page={query.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => onUpdate({ page })}
      />
    </>
  )
}

export function PendingDeliveriesPage({
  query,
  onUpdate,
  onOpenPerson,
  onOpenMedia,
}: {
  query: DeliverySearch
  onUpdate: (patch: Partial<DeliverySearch>) => void
  onOpenPerson?: (personId: string) => void
  onOpenMedia?: (mediaId: string) => void
}) {
  const { pendingQuery, types, error, refetch } = usePendingDeliveries(query)
  const data = pendingQuery.data
  return (
    <>
      <PageHeader
        title="Por entregar"
        description="Personas con medios asignados pendientes de entrega."
      />
      <DeliveryFilters query={query} types={types} onUpdate={onUpdate} />
      <RetryAlert error={error} onRetry={refetch} />
      {pendingQuery.isLoading ? <LoadingList /> : null}
      {data ? (
        <DeliveryResults
          data={data}
          query={query}
          onUpdate={onUpdate}
          onOpenPerson={onOpenPerson}
          onOpenMedia={onOpenMedia}
        />
      ) : null}
    </>
  )
}
