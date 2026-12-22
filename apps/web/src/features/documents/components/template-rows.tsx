import { Pencil, Trash2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Template } from '../schemas'

function TemplateRow({
  item,
  canManage,
  onEdit,
  onDelete,
}: {
  item: Template
  canManage: boolean
  onEdit: (item: Template) => void
  onDelete: (item: Template) => void
}) {
  return (
    <tr className="border-t">
      <td className="px-3 py-2 font-medium">{item.name}</td>
      <td className="px-3 py-2">
        <Badge variant="secondary">v{item.version}</Badge>
      </td>
      <td className="px-3 py-2">
        <Badge variant={item.isActive ? 'default' : 'outline'}>
          {item.isActive ? 'Activa' : 'Inactiva'}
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

export function TemplateRows({
  items,
  canManage,
  onEdit,
  onDelete,
}: {
  items: Template[]
  canManage: boolean
  onEdit: (item: Template) => void
  onDelete: (item: Template) => void
}) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Plantilla</th>
            <th className="px-3 py-2 font-medium">Versión</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            {canManage ? (
              <th className="px-3 py-2 font-medium">Acciones</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <TemplateRow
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
