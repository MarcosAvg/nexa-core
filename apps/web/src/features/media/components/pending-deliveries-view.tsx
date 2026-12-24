import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ClipboardList } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import { LoadingList } from '@/components/shared/loading-list'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { RetryAlert } from '@/components/shared/retry-alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { useAuth } from '@/features/auth'
import { mediaKeys } from '@/lib/query-keys'
import { fetchMediaTypes, fetchPendingDeliveries } from '../api/media-api'
import { assignmentOriginLabels } from '../domain/labels'
import type { MediaSearch, MediaType, PendingDeliveryPage } from '../schemas'
import { PendingDeliveriesTable } from './pending-deliveries-table'

const emptyPendingFilters: Partial<MediaSearch> = {
  page: 1,
  search: '',
  mediaTypeId: '',
  origin: '',
}

function usePendingData(query: MediaSearch) {
  const canCatalogs = useAuth().can('catalogs.view')
  const pendingQuery = useQuery({
    queryKey: mediaKeys.pendingDeliveries(JSON.stringify(query)),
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

function PendingFilters({
  query,
  types,
  onUpdate,
}: {
  query: MediaSearch
  types: MediaType[]
  onUpdate: (patch: Partial<MediaSearch>) => void
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <Input
        type="search"
        aria-label="Buscar entregas pendientes"
        placeholder="Buscar folio o persona…"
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
              origin: event.target.value as MediaSearch['origin'],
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

function hasPendingFilters(query: MediaSearch) {
  return Boolean(query.search || query.origin || query.mediaTypeId)
}

function PendingResults({
  data,
  query,
  onUpdate,
  onOpen,
}: {
  data: PendingDeliveryPage
  query: MediaSearch
  onUpdate: (patch: Partial<MediaSearch>) => void
  onOpen: (mediaId: string) => void
}) {
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Sin entregas pendientes"
        description="No hay medios asignados pendientes de entrega con estos filtros."
        action={
          hasPendingFilters(query) ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => onUpdate(emptyPendingFilters)}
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
      <PendingDeliveriesTable items={data.items} onOpen={onOpen} />
      <PaginationControls
        page={query.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => onUpdate({ page })}
      />
    </>
  )
}

export function PendingDeliveriesView({
  query,
  onUpdate,
  onOpen,
}: {
  query: MediaSearch
  onUpdate: (patch: Partial<MediaSearch>) => void
  onOpen: (mediaId: string) => void
}) {
  const { pendingQuery, types, error, refetch } = usePendingData(query)
  const data = pendingQuery.data
  return (
    <>
      <PendingFilters query={query} types={types} onUpdate={onUpdate} />
      <RetryAlert error={error} onRetry={refetch} />
      {pendingQuery.isLoading ? <LoadingList /> : null}
      {data ? (
        <PendingResults
          data={data}
          query={query}
          onUpdate={onUpdate}
          onOpen={onOpen}
        />
      ) : null}
    </>
  )
}
