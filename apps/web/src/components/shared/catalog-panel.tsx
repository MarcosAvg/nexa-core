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
import { ErrorAlert } from '@/components/shared/error-alert'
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
          <Button type="button" size="sm" onClick={onNew}>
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
}: {
  items: T[] | undefined
  isLoading: boolean
  error: unknown
  canManage: boolean
  onEdit: (item: T) => void
  onDelete: (item: T) => void
}) {
  return (
    <>
      {error ? <ErrorAlert error={error} /> : null}
      {isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Cargando…
        </p>
      ) : null}
      {items ? (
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
      />
      {form ? (
        <CatalogForm
          key={form.item?.id ?? 'new'}
          item={form.item}
          semanticOptions={semanticOptions}
          textLabel={textLabel}
          onSave={save}
          onSaved={invalidate}
          onClose={() => setForm(null)}
        />
      ) : null}
      {deleting ? (
        <CatalogDeleteDialog
          key={deleting.id}
          item={deleting}
          deleteItem={deleteItem}
          onSaved={invalidate}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </section>
  )
}
