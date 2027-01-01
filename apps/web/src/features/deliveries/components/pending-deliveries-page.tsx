import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ClipboardList } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import { ExportMenu } from '@/components/shared/export-menu'
import { LoadingList } from '@/components/shared/loading-list'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { RetryAlert } from '@/components/shared/retry-alert'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { fetchMediaTypes } from '@/features/media'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
} from '@/features/structure'
import { deliveriesKeys, mediaKeys, structureKeys } from '@/lib/query-keys'
import {
  downloadPendingDeliveriesExport,
  fetchPendingDeliveries,
} from '../api/deliveries-api'
import type { DeliverySearch, PendingDeliveriesPage } from '../schemas'
import {
  PendingDeliveryFilters,
  emptyDeliveryFilters,
} from './pending-delivery-filters'
import { PendingDeliveryPersonCard } from './pending-delivery-person-card'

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
  const unitsQuery = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  const nodesQuery = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  return {
    pendingQuery,
    types: typesQuery.data ?? [],
    units: unitsQuery.data ?? [],
    nodes: nodesQuery.data ?? [],
    error: pendingQuery.error ?? typesQuery.error,
    refetch: () => {
      void pendingQuery.refetch()
      void typesQuery.refetch()
      void unitsQuery.refetch()
      void nodesQuery.refetch()
    },
  }
}

function hasFilters(query: DeliverySearch) {
  return Boolean(
    query.search ||
    query.origin.length ||
    query.step.length ||
    query.mediaTypeId.length ||
    query.organizationalUnitId.length ||
    query.buildingId.length ||
    query.baseFloorId.length,
  )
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
        description="No hay personas con medios pendientes de programación, responsiva o entrega con estos filtros."
        action={
          hasFilters(query) ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => onUpdate(emptyDeliveryFilters)}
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

function PendingDeliveriesExportMenu({ query }: { query: DeliverySearch }) {
  return (
    <ExportMenu
      filenamePrefix="Por_Entregar_Nexa"
      options={[
        {
          label: 'Exportar (filtro actual)',
          loadFile: () => downloadPendingDeliveriesExport(query),
        },
        {
          label: 'Todas las unidades (ZIP)',
          loadFile: () =>
            downloadPendingDeliveriesExport(query, {
              group: 'unit',
              format: 'zip',
            }),
          extension: 'zip',
        },
      ]}
    />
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
  const { pendingQuery, types, units, nodes, error, refetch } =
    usePendingDeliveries(query)
  const data = pendingQuery.data
  return (
    <>
      <PageHeader
        title="Por entregar"
        description="Personas con medios asignados pendientes de programar, firmar responsiva o entregar."
        actions={<PendingDeliveriesExportMenu query={query} />}
      />
      <PendingDeliveryFilters
        query={query}
        types={types}
        units={units}
        nodes={nodes}
        onUpdate={onUpdate}
      />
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
