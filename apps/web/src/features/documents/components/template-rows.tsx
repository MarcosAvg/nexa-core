import { Pencil, Trash2 } from 'lucide-react'

import {
  ReorderButtons,
  ReorderHandle,
  type DragController,
} from '@/components/shared/reorder'
import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { StatusBadge } from '@/components/shared/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Template } from '../schemas'

type MediaTypeOption = { id: string; name: string }

export type TemplateRowsProps = {
  items: Template[]
  mediaTypes: MediaTypeOption[]
  canManage: boolean
  reorder: DragController
  onEdit: (item: Template) => void
  onDelete: (item: Template) => void
}

function mediaTypeLabel(
  template: Template,
  mediaTypes: MediaTypeOption[],
): string {
  if (!template.mediaTypeId) return 'Genérica'
  return (
    mediaTypes.find((type) => type.id === template.mediaTypeId)?.name ??
    'Tipo de medio'
  )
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

function buildColumns({
  mediaTypes,
  canManage,
  reorder,
  onEdit,
  onDelete,
}: Pick<
  TemplateRowsProps,
  'mediaTypes' | 'canManage' | 'reorder' | 'onEdit' | 'onDelete'
>): Array<DataTableColumn<Template>> {
  const columns: Array<DataTableColumn<Template>> = []
  if (canManage) {
    columns.push({
      id: 'order',
      header: <span className="sr-only">Orden</span>,
      className: 'w-12',
      cell: (item) => (
        <ReorderHandle id={item.id} label={item.name} controller={reorder} />
      ),
    })
  }
  columns.push(
    {
      id: 'name',
      header: 'Plantilla',
      cell: (item) => <span className="font-medium">{item.name}</span>,
    },
    {
      id: 'mediaType',
      header: 'Tipo de medio',
      cell: (item) => mediaTypeLabel(item, mediaTypes),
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
  )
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
  mediaTypes,
  canManage,
  reorder,
  onEdit,
  onDelete,
}: TemplateRowsProps & { item: Template }) {
  return (
    <article
      {...reorder.targetProps(item.id)}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4 data-[dragging=true]:opacity-50 data-[over=true]:ring-2 data-[over=true]:ring-ring"
    >
      <p className="font-medium">{item.name}</p>
      <div className="flex flex-wrap gap-1">
        <Badge variant="outline">{mediaTypeLabel(item, mediaTypes)}</Badge>
        <Badge variant="secondary">v{item.version}</Badge>
        <StatusBadge tone={item.isActive ? 'success' : 'neutral'}>
          {item.isActive ? 'Activa' : 'Inactiva'}
        </StatusBadge>
      </div>
      {canManage ? (
        <div className="flex gap-2">
          <ReorderButtons id={item.id} label={item.name} controller={reorder} />
          <TemplateActions
            item={item}
            mobile
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </div>
      ) : null}
    </article>
  )
}

export function TemplateRows({
  items,
  mediaTypes,
  canManage,
  reorder,
  onEdit,
  onDelete,
}: TemplateRowsProps) {
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(item) => item.id}
          columns={buildColumns({
            mediaTypes,
            canManage,
            reorder,
            onEdit,
            onDelete,
          })}
          getRowProps={(item) => reorder.targetProps(item.id)}
        />
      </div>
      <div className="flex flex-col gap-3 lg:hidden">
        {items.map((item) => (
          <TemplateCard
            key={item.id}
            item={item}
            items={items}
            mediaTypes={mediaTypes}
            canManage={canManage}
            reorder={reorder}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </>
  )
}
