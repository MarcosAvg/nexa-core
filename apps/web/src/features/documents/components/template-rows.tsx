import { Pencil, Trash2 } from 'lucide-react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { StatusBadge } from '@/components/shared/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Template } from '../schemas'

type TemplateRowsProps = {
  items: Template[]
  canManage: boolean
  onEdit: (item: Template) => void
  onDelete: (item: Template) => void
}

function TemplateActions({
  item,
  mobile,
  onEdit,
  onDelete,
}: {
  item: Template
  mobile?: boolean
  onEdit: TemplateRowsProps['onEdit']
  onDelete: TemplateRowsProps['onDelete']
}) {
  const className = mobile ? 'min-h-11 flex-1' : undefined
  const size = mobile ? 'default' : 'sm'
  return (
    <div className={mobile ? 'flex gap-2' : 'flex justify-end gap-2'}>
      <Button
        type="button"
        variant="outline"
        size={size}
        className={className}
        onClick={() => onEdit(item)}
      >
        <Pencil aria-hidden="true" />
        Editar
      </Button>
      <Button
        type="button"
        variant="outline"
        size={size}
        className={className}
        onClick={() => onDelete(item)}
      >
        <Trash2 aria-hidden="true" />
        Eliminar
      </Button>
    </div>
  )
}

function buildColumns(
  canManage: boolean,
  onEdit: TemplateRowsProps['onEdit'],
  onDelete: TemplateRowsProps['onDelete'],
): Array<DataTableColumn<Template>> {
  const columns: Array<DataTableColumn<Template>> = [
    {
      id: 'name',
      header: 'Plantilla',
      cell: (item) => <span className="font-medium">{item.name}</span>,
    },
    {
      id: 'version',
      header: 'Versión',
      cell: (item) => <Badge variant="secondary">v{item.version}</Badge>,
    },
    {
      id: 'status',
      header: 'Estado',
      cell: (item) => (
        <StatusBadge tone={item.isActive ? 'success' : 'neutral'}>
          {item.isActive ? 'Activa' : 'Inactiva'}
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
        <TemplateActions item={item} onEdit={onEdit} onDelete={onDelete} />
      ),
    })
  }
  return columns
}

function TemplateCard({
  item,
  canManage,
  onEdit,
  onDelete,
}: TemplateRowsProps & { item: Template }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <p className="font-medium">{item.name}</p>
      <div className="flex flex-wrap gap-1">
        <Badge variant="secondary">v{item.version}</Badge>
        <StatusBadge tone={item.isActive ? 'success' : 'neutral'}>
          {item.isActive ? 'Activa' : 'Inactiva'}
        </StatusBadge>
      </div>
      {canManage ? (
        <TemplateActions
          item={item}
          mobile
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ) : null}
    </article>
  )
}

export function TemplateRows({
  items,
  canManage,
  onEdit,
  onDelete,
}: TemplateRowsProps) {
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(item) => item.id}
          columns={buildColumns(canManage, onEdit, onDelete)}
        />
      </div>
      <div className="flex flex-col gap-3 lg:hidden">
        {items.map((item) => (
          <TemplateCard
            key={item.id}
            item={item}
            items={items}
            canManage={canManage}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </>
  )
}
