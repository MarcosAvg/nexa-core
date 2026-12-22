import { Pencil, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import type { CatalogItem } from './catalog-types'

type CatalogTableProps<T extends CatalogItem> = {
  items: T[]
  canManage: boolean
  renderName?: (item: T) => ReactNode
  onEdit: (item: T) => void
  onDelete: (item: T) => void
}

function ItemName<T extends CatalogItem>({
  item,
  renderName,
}: {
  item: T
  renderName?: (item: T) => ReactNode
}) {
  return (
    <div>
      <div className="font-medium">
        {renderName ? renderName(item) : item.name}
      </div>
      {item.description ? (
        <p className="text-xs text-muted-foreground">{item.description}</p>
      ) : null}
    </div>
  )
}

function ItemActions<T extends CatalogItem>({
  item,
  onEdit,
  onDelete,
}: {
  item: T
  onEdit: (item: T) => void
  onDelete: (item: T) => void
}) {
  return (
    <div className="flex gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onEdit(item)}
      >
        <Pencil aria-hidden="true" />
        Editar
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onDelete(item)}
      >
        <Trash2 aria-hidden="true" />
        Eliminar
      </Button>
    </div>
  )
}

function buildColumns<T extends CatalogItem>(
  canManage: boolean,
  renderName: ((item: T) => ReactNode) | undefined,
  onEdit: (item: T) => void,
  onDelete: (item: T) => void,
): Array<DataTableColumn<T>> {
  const columns: Array<DataTableColumn<T>> = [
    {
      id: 'name',
      header: 'Nombre',
      cell: (item) => <ItemName item={item} renderName={renderName} />,
    },
    {
      id: 'status',
      header: 'Estado',
      cell: (item) => (
        <StatusBadge tone={item.isActive ? 'success' : 'neutral'}>
          {item.isActive ? 'Activo' : 'Inactivo'}
        </StatusBadge>
      ),
    },
  ]
  if (canManage) {
    columns.push({
      id: 'actions',
      header: 'Acciones',
      align: 'right',
      cell: (item) => (
        <ItemActions item={item} onEdit={onEdit} onDelete={onDelete} />
      ),
    })
  }
  return columns
}

function CatalogCard<T extends CatalogItem>({
  item,
  canManage,
  renderName,
  onEdit,
  onDelete,
}: CatalogTableProps<T> & { item: T }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <ItemName item={item} renderName={renderName} />
      <StatusBadge
        tone={item.isActive ? 'success' : 'neutral'}
        className="self-start"
      >
        {item.isActive ? 'Activo' : 'Inactivo'}
      </StatusBadge>
      {canManage ? (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1"
            onClick={() => onEdit(item)}
          >
            <Pencil aria-hidden="true" />
            Editar
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1"
            onClick={() => onDelete(item)}
          >
            <Trash2 aria-hidden="true" />
            Eliminar
          </Button>
        </div>
      ) : null}
    </article>
  )
}

export function CatalogTable<T extends CatalogItem>({
  items,
  canManage,
  renderName,
  onEdit,
  onDelete,
}: CatalogTableProps<T>) {
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(item) => item.id}
          columns={buildColumns(canManage, renderName, onEdit, onDelete)}
        />
      </div>
      <div className="flex flex-col gap-3 lg:hidden">
        {items.map((item) => (
          <CatalogCard
            key={item.id}
            item={item}
            items={items}
            canManage={canManage}
            renderName={renderName}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </>
  )
}
