import { Pencil, Trash2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { CatalogItem } from './catalog-types'

function CatalogRow<T extends CatalogItem>({
  item,
  canManage,
  onEdit,
  onDelete,
}: {
  item: T
  canManage: boolean
  onEdit: (item: T) => void
  onDelete: (item: T) => void
}) {
  return (
    <tr className="border-t">
      <td className="px-3 py-2">
        <p className="font-medium">{item.name}</p>
        {item.description ? (
          <p className="text-xs text-muted-foreground">{item.description}</p>
        ) : null}
      </td>
      <td className="px-3 py-2">
        <Badge variant={item.isActive ? 'default' : 'outline'}>
          {item.isActive ? 'Activo' : 'Inactivo'}
        </Badge>
      </td>
      {canManage ? (
        <td className="px-3 py-2">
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
        </td>
      ) : null}
    </tr>
  )
}

export function CatalogTable<T extends CatalogItem>({
  items,
  canManage,
  onEdit,
  onDelete,
}: {
  items: T[]
  canManage: boolean
  onEdit: (item: T) => void
  onDelete: (item: T) => void
}) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Nombre</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            {canManage ? (
              <th className="px-3 py-2 font-medium">Acciones</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <CatalogRow
              key={item.id}
              item={item}
              canManage={canManage}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
