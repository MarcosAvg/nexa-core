import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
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
import type { Media, MediaSearch } from '../schemas'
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
  return {
    mediaQuery,
    types: typesQuery.data ?? [],
    nodes: nodesQuery.data ?? [],
    error:
      mediaQuery.error ??
      typesQuery.error ??
      nodesQuery.error ??
      unitsQuery.error,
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
          <Button type="button" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nuevo medio
          </Button>
        ) : undefined
      }
    />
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
  const { mediaQuery, types, nodes, error } = useMediaListData(query)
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
      {error ? <ErrorAlert error={error} /> : null}
      {mediaQuery.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Cargando medios…
        </p>
      ) : null}
      {data ? (
        <>
          {data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay medios que coincidan con los filtros.
            </p>
          ) : (
            <MediaTable items={data.items} />
          )}
          <PaginationControls
            page={query.page}
            pageSize={data.pageSize}
            total={data.total}
            onPageChange={(page) => onUpdate({ page })}
          />
        </>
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
