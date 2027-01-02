import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CreditCard, Plus, Upload } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/shared/empty-state'
import { LoadingList } from '@/components/shared/loading-list'
import { RetryAlert } from '@/components/shared/retry-alert'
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
import type {
  Media,
  MediaPage as MediaPageData,
  MediaSearch,
  MediaType,
} from '../schemas'
import { AssignDialog } from './assign-dialog'
import { MediaDialog } from './media-dialog'
import { MediaFilters } from './media-filters'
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
    units: unitsQuery.data ?? [],
    error:
      mediaQuery.error ??
      typesQuery.error ??
      nodesQuery.error ??
      unitsQuery.error,
    refetch,
  }
}

export function MediaHeader({
  canManage,
  onNew,
  onImport,
  exportAction,
  usageAction,
}: {
  canManage: boolean
  onNew: () => void
  onImport: () => void
  exportAction: React.ReactNode
  usageAction?: React.ReactNode
}) {
  return (
    <PageHeader
      title="Medios de acceso"
      description="Inventario, asignaciones, programación, entrega y responsivas."
      actions={
        <div className="flex flex-wrap gap-2">
          {usageAction}
          {exportAction}
          {canManage ? (
            <>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={onImport}
              >
                <Upload aria-hidden="true" />
                Importar medios
              </Button>
              <Button type="button" className="min-h-11" onClick={onNew}>
                <Plus aria-hidden="true" />
                Nuevo medio
              </Button>
            </>
          ) : null}
        </div>
      }
    />
  )
}

const emptyFilters: Partial<MediaSearch> = {
  status: [],
  mediaTypeId: [],
  buildingId: [],
  search: '',
  organizationalUnitId: [],
  page: 1,
}

function hasFilters(query: MediaSearch): boolean {
  return Boolean(
    query.status.length ||
    query.mediaTypeId.length ||
    query.buildingId.length ||
    query.search ||
    query.organizationalUnitId.length,
  )
}

function MediaResults({
  data,
  query,
  onUpdate,
  onOpen,
  onAssign,
  onEdit,
}: {
  data: MediaPageData
  query: MediaSearch
  onUpdate: (patch: Partial<MediaSearch>) => void
  onOpen: (id: string) => void
  onAssign?: (id: string) => void
  onEdit?: (media: Media) => void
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
      <MediaTable
        items={data.items}
        onOpen={onOpen}
        onAssign={onAssign}
        onEdit={onEdit}
      />
      <PaginationControls
        page={query.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => onUpdate({ page })}
      />
    </>
  )
}

export function useMediaPageActions(canManage: boolean) {
  const [form, setForm] = useState<{ item: Media | null } | null>(null)
  const [assignId, setAssignId] = useState<string | null>(null)
  return {
    form,
    setForm,
    assignId,
    setAssignId,
    onAssign: canManage ? setAssignId : undefined,
    onEdit: canManage ? (media: Media) => setForm({ item: media }) : undefined,
  }
}

function MediaDialogs({
  canManage,
  actions,
  types,
}: {
  canManage: boolean
  actions: ReturnType<typeof useMediaPageActions>
  types: MediaType[]
}) {
  return (
    <>
      {actions.form && types.length > 0 ? (
        <MediaDialog
          key={actions.form.item?.id ?? 'new'}
          mode={actions.form.item ? 'edit' : 'create'}
          item={actions.form.item}
          types={types}
          onClose={() => actions.setForm(null)}
        />
      ) : null}
      {canManage && actions.assignId ? (
        <AssignDialog
          open
          mediaId={actions.assignId}
          onClose={() => actions.setAssignId(null)}
        />
      ) : null}
    </>
  )
}

export function InventoryMediaView({
  query,
  onUpdate,
  onOpen,
  canManage,
  actions,
}: {
  query: MediaSearch
  onUpdate: (patch: Partial<MediaSearch>) => void
  onOpen: (id: string) => void
  canManage: boolean
  actions: ReturnType<typeof useMediaPageActions>
}) {
  const { mediaQuery, types, nodes, units, error, refetch } = useMediaListData({
    ...query,
    detailId: '',
  })
  const data = mediaQuery.data
  return (
    <>
      <MediaFilters
        query={query}
        types={types}
        nodes={nodes}
        units={units}
        onUpdate={onUpdate}
      />
      <RetryAlert error={error} onRetry={refetch} />
      {mediaQuery.isLoading ? <LoadingList /> : null}
      {data ? (
        <MediaResults
          data={data}
          query={query}
          onUpdate={onUpdate}
          onOpen={onOpen}
          onAssign={actions.onAssign}
          onEdit={actions.onEdit}
        />
      ) : null}
      <MediaDialogs canManage={canManage} actions={actions} types={types} />
    </>
  )
}
