import { Pencil, Trash2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { flattenTree } from '@/lib/tree'
import type { OrganizationalUnit, OrgType } from '../schemas'

function OrgUnitRow({
  unit,
  typeName,
  canManage,
  onEdit,
  onDelete,
}: {
  unit: ReturnType<typeof flattenTree<OrganizationalUnit>>[number]
  typeName: string
  canManage: boolean
  onEdit: (unit: OrganizationalUnit) => void
  onDelete: (unit: OrganizationalUnit) => void
}) {
  return (
    <tr className="border-t">
      <td
        className="px-3 py-2 font-medium"
        style={{ paddingLeft: `${Math.min(unit.depth, 5) * 16 + 12}px` }}
      >
        {unit.name}
      </td>
      <td className="px-3 py-2 text-muted-foreground">{typeName}</td>
      <td className="px-3 py-2">
        <Badge variant={unit.isActive ? 'default' : 'outline'}>
          {unit.isActive ? 'Activa' : 'Inactiva'}
        </Badge>
      </td>
      {canManage ? (
        <td className="px-3 py-2">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEdit(unit)}
            >
              <Pencil aria-hidden="true" />
              Editar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onDelete(unit)}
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

export function OrgUnitRows({
  units,
  types,
  canManage,
  onEdit,
  onDelete,
}: {
  units: OrganizationalUnit[]
  types: OrgType[]
  canManage: boolean
  onEdit: (unit: OrganizationalUnit) => void
  onDelete: (unit: OrganizationalUnit) => void
}) {
  const typeNames = new Map(types.map((type) => [type.id, type.name]))
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Unidad</th>
            <th className="px-3 py-2 font-medium">Tipo</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            {canManage ? (
              <th className="px-3 py-2 font-medium">Acciones</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {flattenTree(units).map((unit) => (
            <OrgUnitRow
              key={unit.id}
              unit={unit}
              typeName={typeNames.get(unit.unitTypeId) ?? '—'}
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
