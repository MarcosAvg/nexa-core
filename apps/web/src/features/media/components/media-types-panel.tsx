import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { CatalogDeleteDialog } from '@/components/shared/catalog-delete-dialog'
import { CatalogTable } from '@/components/shared/catalog-table'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { useReorder, type DragController } from '@/components/shared/reorder'
import { SectionHeader } from '@/components/shared/section-header'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { fetchBuildings } from '@/features/structure'
import { mediaKeys, structureKeys } from '@/lib/query-keys'
import {
  deleteMediaType,
  fetchMediaTypes,
  reorderMediaTypes,
} from '../api/media-api'
import type { MediaType } from '../schemas'
import { MediaTypeForm } from './media-type-form'

const NO_TYPES: MediaType[] = []

type ContentProps = {
  items: MediaType[] | undefined
  isLoading: boolean
  error: unknown
  nodesError: unknown
  canManage: boolean
  reorder: DragController
  onNew: () => void
  onEdit: (item: MediaType) => void
  onDelete: (item: MediaType) => void
}

function TypesContent({
  items,
  isLoading,
  error,
  nodesError,
  canManage,
  reorder,
  onNew,
  onEdit,
  onDelete,
}: ContentProps) {
  return (
    <>
      <SectionHeader
        title="Tipos de medio"
        description="Tipos configurables y las ubicaciones donde puede utilizarse cada uno."
        actions={
          canManage ? (
            <Button
              type="button"
              size="sm"
              className="min-h-11"
              onClick={onNew}
            >
              <Plus aria-hidden="true" />
              Nuevo
            </Button>
          ) : undefined
        }
      />
      {error ? <ErrorAlert error={error} /> : null}
      {nodesError ? <ErrorAlert error={nodesError} /> : null}
      {isLoading ? <LoadingList /> : null}
      {items?.length === 0 ? (
        <EmptyState
          title="Sin tipos de medio"
          description="Aún no hay tipos configurados."
        />
      ) : null}
      {items && items.length > 0 ? (
        <CatalogTable
          items={items}
          canManage={canManage}
          renderName={(item) => (
            <MediaTypeLabel
              name={item.name}
              color={item.color}
              variant="badge"
            />
          )}
          reorder={reorder}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ) : null}
    </>
  )
}

export function MediaTypesPanel() {
  const canManage = useAuth().can('catalogs.manage')
  const queryClient = useQueryClient()
  const [form, setForm] = useState<{ item: MediaType | null } | null>(null)
  const [deleting, setDeleting] = useState<MediaType | null>(null)
  const types = useQuery({
    queryKey: mediaKeys.types,
    queryFn: fetchMediaTypes,
  })
  const buildings = useQuery({
    queryKey: structureKeys.buildings,
    queryFn: fetchBuildings,
  })
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['media'] })
    await queryClient.invalidateQueries({ queryKey: ['personnel'] })
  }
  const { ordered, controller: reorder } = useReorder(
    types.data ?? NO_TYPES,
    async (ids) => {
      await reorderMediaTypes(ids)
      await invalidate()
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
    },
  )
  return (
    <section className="flex flex-col gap-4">
      <TypesContent
        items={types.isLoading ? undefined : ordered}
        isLoading={types.isLoading}
        error={types.error}
        nodesError={buildings.error}
        canManage={canManage}
        reorder={reorder}
        onNew={() => setForm({ item: null })}
        onEdit={(item) => setForm({ item })}
        onDelete={setDeleting}
      />
      {form ? (
        <MediaTypeForm
          key={form.item?.id ?? 'new'}
          item={form.item}
          buildings={buildings.data ?? []}
          existingTypes={types.data ?? []}
          onClose={() => setForm(null)}
        />
      ) : null}
      {deleting ? (
        <CatalogDeleteDialog
          item={deleting}
          title="Eliminar tipo de medio"
          successMessage="Tipo de medio eliminado"
          deleteItem={deleteMediaType}
          onSaved={invalidate}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </section>
  )
}
