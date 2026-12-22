import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { CatalogDeleteDialog } from '@/components/shared/catalog-delete-dialog'
import { CatalogForm } from '@/components/shared/catalog-form'
import { CatalogTable } from '@/components/shared/catalog-table'
import type {
  CatalogFormValues,
  CatalogItem,
  SemanticOption,
} from '@/components/shared/catalog-types'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { SectionHeader } from '@/components/shared/section-header'
import { Button } from '@/components/ui/button'

export type { CatalogItem, CatalogFormValues } from './catalog-types'

type CatalogPanelProps<T extends CatalogItem> = {
  title: string
  description: string
  queryKey: readonly unknown[]
  fetchItems: () => Promise<T[]>
  createItem: (values: CatalogFormValues) => Promise<unknown>
  updateItem: (id: string, values: CatalogFormValues) => Promise<unknown>
  deleteItem: (id: string) => Promise<void>
  canManage: boolean
  semanticOptions?: SemanticOption[]
  textLabel?: string
}

function CatalogPanelHeader({
  title,
  description,
  canManage,
  onNew,
}: {
  title: string
  description: string
  canManage: boolean
  onNew: () => void
}) {
  return (
    <SectionHeader
      title={title}
      description={description}
      actions={
        canManage ? (
          <Button type="button" size="sm" className="min-h-11" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nuevo
          </Button>
        ) : undefined
      }
    />
  )
}

function CatalogPanelContent<T extends CatalogItem>({
  items,
  isLoading,
  error,
  canManage,
  onEdit,
  onDelete,
  onRetry,
}: {
  items: T[] | undefined
  isLoading: boolean
  error: unknown
  canManage: boolean
  onEdit: (item: T) => void
  onDelete: (item: T) => void
  onRetry: () => void
}) {
  return (
    <>
      {error ? (
        <ErrorAlert
          error={error}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={onRetry}
            >
              Reintentar
            </Button>
          }
        />
      ) : null}
      {isLoading ? <LoadingList /> : null}
      {items && items.length === 0 ? (
        <EmptyState
          title="Sin elementos"
          description="Aún no hay registros en este catálogo."
        />
      ) : null}
      {items && items.length > 0 ? (
        <CatalogTable
          items={items}
          canManage={canManage}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ) : null}
    </>
  )
}

function CatalogPanelOverlays<T extends CatalogItem>({
  form,
  onCloseForm,
  deleting,
  onCloseDelete,
  semanticOptions,
  textLabel,
  save,
  invalidate,
  deleteItem,
}: {
  form: { item: T | null } | null
  onCloseForm: () => void
  deleting: T | null
  onCloseDelete: () => void
  semanticOptions?: SemanticOption[]
  textLabel: string
  save: (
    values: CatalogFormValues,
    item: CatalogItem | null,
  ) => Promise<unknown>
  invalidate: () => Promise<void>
  deleteItem: (id: string) => Promise<void>
}) {
  return (
    <>
      {form ? (
        <CatalogForm
          key={form.item?.id ?? 'new'}
          item={form.item}
          semanticOptions={semanticOptions}
          textLabel={textLabel}
          onSave={save}
          onSaved={invalidate}
          onClose={onCloseForm}
        />
      ) : null}
      {deleting ? (
        <CatalogDeleteDialog
          key={deleting.id}
          item={deleting}
          deleteItem={deleteItem}
          onSaved={invalidate}
          onClose={onCloseDelete}
        />
      ) : null}
    </>
  )
}

export function CatalogPanel<T extends CatalogItem>({
  title,
  description,
  queryKey,
  fetchItems,
  createItem,
  updateItem,
  deleteItem,
  canManage,
  semanticOptions,
  textLabel = 'Descripción',
}: CatalogPanelProps<T>) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<{ item: T | null } | null>(null)
  const [deleting, setDeleting] = useState<T | null>(null)
  const query = useQuery({ queryKey, queryFn: fetchItems })
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey })
  }
  const save = (values: CatalogFormValues, item: CatalogItem | null) =>
    item ? updateItem(item.id, values) : createItem(values)

  return (
    <section className="flex flex-col gap-4">
      <CatalogPanelHeader
        title={title}
        description={description}
        canManage={canManage}
        onNew={() => setForm({ item: null })}
      />
      <CatalogPanelContent
        items={query.data}
        isLoading={query.isLoading}
        error={query.error}
        canManage={canManage}
        onEdit={(item) => setForm({ item })}
        onDelete={setDeleting}
        onRetry={() => void query.refetch()}
      />
      <CatalogPanelOverlays
        form={form}
        onCloseForm={() => setForm(null)}
        deleting={deleting}
        onCloseDelete={() => setDeleting(null)}
        semanticOptions={semanticOptions}
        textLabel={textLabel}
        save={save}
        invalidate={invalidate}
        deleteItem={deleteItem}
      />
    </section>
  )
}
