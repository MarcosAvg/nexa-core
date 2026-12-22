import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CreditCard, Plus } from 'lucide-react'
import { useState } from 'react'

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
import { mediaKeys, structureKeys } from '@/lib/query-keys'
import { fetchMediaList, fetchMediaTypes } from '../api/media-api'
import type { Media, MediaPage as MediaPageData, MediaSearch } from '../schemas'
import { MediaFilters } from './media-filters'
import { MediaForm } from './media-form'
import { MediaTable } from './media-table'

function useMediaListData(query: MediaSearch) {
  const canCatalogs = useAuth().can('catalogs.view')
  const mediaQuery = useQuery({
    queryKey: mediaKeys.list(JSON.stringify(query)),
    queryFn: () => fetchMediaList(query),
    placeholderData: keepPreviousData,
  })
  const typesQuery = useQuery({
    queryKey: mediaKeys.types,
    queryFn: fetchMediaTypes,
    enabled: canCatalogs,
  })
  const nodesQuery = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  const unitsQuery = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  const refetch = () => {
    void mediaQuery.refetch()
    void typesQuery.refetch()
    void nodesQuery.refetch()
    void unitsQuery.refetch()
  }
  return {
    mediaQuery,
    types: typesQuery.data ?? [],
    nodes: nodesQuery.data ?? [],
    error:
      mediaQuery.error ??
      typesQuery.error ??
      nodesQuery.error ??
      unitsQuery.error,
    refetch,
  }
}

function MediaHeader({
  canManage,
  onNew,
}: {
  canManage: boolean
  onNew: () => void
}) {
  return (
    <PageHeader
      title="Medios de acceso"
      description="Inventario, permisos por nodo, asignaciones y responsivas."
      actions={
        canManage ? (
          <Button type="button" className="min-h-11" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nuevo medio
          </Button>
        ) : undefined
      }
    />
  )
}

const emptyFilters: Partial<MediaSearch> = {
  status: '',
  mediaTypeId: '',
  buildingNodeId: '',
  page: 1,
}

function hasFilters(query: MediaSearch): boolean {
  return Boolean(query.status || query.mediaTypeId || query.buildingNodeId)
}

function MediaResults({
  data,
  query,
  onUpdate,
}: {
  data: MediaPageData
  query: MediaSearch
  onUpdate: (patch: Partial<MediaSearch>) => void
}) {
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={CreditCard}
        title="Sin medios"
        description="No hay medios que coincidan con los filtros."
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
      <MediaTable items={data.items} />
      <PaginationControls
        page={query.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => onUpdate({ page })}
      />
    </>
  )
}

export function MediaPage({
  query,
  onUpdate,
}: {
  query: MediaSearch
  onUpdate: (patch: Partial<MediaSearch>) => void
}) {
  const canManage = useAuth().can('media.manage')
  const [form, setForm] = useState<{ item: Media | null } | null>(null)
  const { mediaQuery, types, nodes, error, refetch } = useMediaListData(query)
  const data = mediaQuery.data
  return (
    <>
      <MediaHeader
        canManage={canManage}
        onNew={() => setForm({ item: null })}
      />
      <MediaFilters
        query={query}
        types={types}
        nodes={nodes}
        onUpdate={onUpdate}
      />
      {error ? (
        <ErrorAlert
          error={error}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={refetch}
            >
              Reintentar
            </Button>
          }
        />
      ) : null}
      {mediaQuery.isLoading ? <LoadingList /> : null}
      {data ? (
        <MediaResults data={data} query={query} onUpdate={onUpdate} />
      ) : null}
      {form && types ? (
        <MediaForm
          key={form.item?.id ?? 'new'}
          item={form.item}
          types={types}
          nodes={nodes}
          onClose={() => setForm(null)}
        />
      ) : null}
    </>
  )
}
