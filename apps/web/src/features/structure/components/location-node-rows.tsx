import { Pencil, Trash2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { flattenTree } from '@/lib/tree'
import type { LocationNode, LocationType } from '../schemas'

function LocationNodeRow({
  node,
  typeName,
  canManage,
  onEdit,
  onDelete,
}: {
  node: ReturnType<typeof flattenTree<LocationNode>>[number]
  typeName: string
  canManage: boolean
  onEdit: (node: LocationNode) => void
  onDelete: (node: LocationNode) => void
}) {
  return (
    <tr className="border-t">
      <td
        className="px-3 py-2 font-medium"
        style={{ paddingLeft: `${Math.min(node.depth, 5) * 16 + 12}px` }}
      >
        {node.name}
      </td>
      <td className="px-3 py-2 text-muted-foreground">{typeName}</td>
      <td className="px-3 py-2">
        <Badge variant={node.hasAccessControl ? 'default' : 'outline'}>
          {node.hasAccessControl ? 'Sí' : 'No'}
        </Badge>
      </td>
      <td className="px-3 py-2">
        <Badge variant={node.isActive ? 'default' : 'outline'}>
          {node.isActive ? 'Activo' : 'Inactivo'}
        </Badge>
      </td>
      {canManage ? (
        <td className="px-3 py-2">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEdit(node)}
            >
              <Pencil aria-hidden="true" />
              Editar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onDelete(node)}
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

export function LocationNodeRows({
  nodes,
  types,
  canManage,
  onEdit,
  onDelete,
}: {
  nodes: LocationNode[]
  types: LocationType[]
  canManage: boolean
  onEdit: (node: LocationNode) => void
  onDelete: (node: LocationNode) => void
}) {
  const typeNames = new Map(types.map((type) => [type.id, type.name]))
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Nodo</th>
            <th className="px-3 py-2 font-medium">Tipo</th>
            <th className="px-3 py-2 font-medium">Control</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            {canManage ? (
              <th className="px-3 py-2 font-medium">Acciones</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {flattenTree(nodes).map((node) => (
            <LocationNodeRow
              key={node.id}
              node={node}
              typeName={typeNames.get(node.nodeTypeId) ?? node.semanticKind}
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
