import { Pencil, Trash2 } from 'lucide-react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { flattenTree } from '@/lib/tree'
import type { LocationNode, LocationType } from '../schemas'

type NodeRow = ReturnType<typeof flattenTree<LocationNode>>[number]

function indent(depth: number): string {
  return `${Math.min(depth, 5) * 16}px`
}

function NodeActions({
  node,
  mobile,
  onEdit,
  onDelete,
}: {
  node: LocationNode
  mobile?: boolean
  onEdit: (node: LocationNode) => void
  onDelete: (node: LocationNode) => void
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
        onClick={() => onEdit(node)}
      >
        <Pencil aria-hidden="true" />
        Editar
      </Button>
      <Button
        type="button"
        variant="outline"
        size={size}
        className={className}
        onClick={() => onDelete(node)}
      >
        <Trash2 aria-hidden="true" />
        Eliminar
      </Button>
    </div>
  )
}

function buildColumns(
  typeNames: Map<string, string>,
  canManage: boolean,
  onEdit: (node: LocationNode) => void,
  onDelete: (node: LocationNode) => void,
): Array<DataTableColumn<NodeRow>> {
  const columns: Array<DataTableColumn<NodeRow>> = [
    {
      id: 'node',
      header: 'Nodo',
      cell: (node) => (
        <span
          className="inline-block font-medium"
          style={{ paddingLeft: indent(node.depth) }}
        >
          {node.name}
        </span>
      ),
    },
    {
      id: 'type',
      header: 'Tipo',
      hideBelow: 'xl',
      cell: (node) => typeNames.get(node.nodeTypeId) ?? node.semanticKind,
    },
    {
      id: 'control',
      header: 'Control',
      cell: (node) => (
        <StatusBadge tone={node.hasAccessControl ? 'info' : 'neutral'}>
          {node.hasAccessControl ? 'Sí' : 'No'}
        </StatusBadge>
      ),
    },
    {
      id: 'status',
      header: 'Estado',
      cell: (node) => (
        <StatusBadge tone={node.isActive ? 'success' : 'neutral'}>
          {node.isActive ? 'Activo' : 'Inactivo'}
        </StatusBadge>
      ),
    },
  ]
  if (canManage) {
    columns.push({
      id: 'actions',
      header: 'Acciones',
      align: 'right',
      cell: (node) => (
        <NodeActions node={node} onEdit={onEdit} onDelete={onDelete} />
      ),
    })
  }
  return columns
}

function NodeCard({
  node,
  typeName,
  canManage,
  onEdit,
  onDelete,
}: {
  node: NodeRow
  typeName: string
  canManage: boolean
  onEdit: (node: LocationNode) => void
  onDelete: (node: LocationNode) => void
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div style={{ paddingLeft: indent(node.depth) }}>
        <p className="font-medium">{node.name}</p>
        <p className="text-xs text-muted-foreground">{typeName}</p>
      </div>
      <div className="flex flex-wrap gap-1">
        <StatusBadge tone={node.hasAccessControl ? 'info' : 'neutral'}>
          Control: {node.hasAccessControl ? 'Sí' : 'No'}
        </StatusBadge>
        <StatusBadge tone={node.isActive ? 'success' : 'neutral'}>
          {node.isActive ? 'Activo' : 'Inactivo'}
        </StatusBadge>
      </div>
      {canManage ? (
        <NodeActions node={node} mobile onEdit={onEdit} onDelete={onDelete} />
      ) : null}
    </article>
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
  const rows = flattenTree(nodes)
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={rows}
          getRowId={(node) => node.id}
          columns={buildColumns(typeNames, canManage, onEdit, onDelete)}
        />
      </div>
      <div className="flex flex-col gap-3 lg:hidden">
        {rows.map((node) => (
          <NodeCard
            key={node.id}
            node={node}
            typeName={typeNames.get(node.nodeTypeId) ?? node.semanticKind}
            canManage={canManage}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </>
  )
}
