import { Pencil, Trash2 } from 'lucide-react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { flattenTree } from '@/lib/tree'
import type { OrganizationalUnit, OrgType } from '../schemas'

type UnitRow = ReturnType<typeof flattenTree<OrganizationalUnit>>[number]

function indent(depth: number): string {
  return `${Math.min(depth, 5) * 16}px`
}

function UnitActions({
  unit,
  mobile,
  onEdit,
  onDelete,
}: {
  unit: OrganizationalUnit
  mobile?: boolean
  onEdit: (unit: OrganizationalUnit) => void
  onDelete: (unit: OrganizationalUnit) => void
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
        onClick={() => onEdit(unit)}
      >
        <Pencil aria-hidden="true" />
        Editar
      </Button>
      <Button
        type="button"
        variant="outline"
        size={size}
        className={className}
        onClick={() => onDelete(unit)}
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
  onEdit: (unit: OrganizationalUnit) => void,
  onDelete: (unit: OrganizationalUnit) => void,
): Array<DataTableColumn<UnitRow>> {
  const columns: Array<DataTableColumn<UnitRow>> = [
    {
      id: 'unit',
      header: 'Unidad',
      cell: (unit) => (
        <span
          className="inline-block font-medium"
          style={{ paddingLeft: indent(unit.depth) }}
        >
          {unit.name}
        </span>
      ),
    },
    {
      id: 'type',
      header: 'Tipo',
      hideBelow: 'xl',
      cell: (unit) => typeNames.get(unit.unitTypeId) ?? '—',
    },
    {
      id: 'status',
      header: 'Estado',
      cell: (unit) => (
        <StatusBadge tone={unit.isActive ? 'success' : 'neutral'}>
          {unit.isActive ? 'Activa' : 'Inactiva'}
        </StatusBadge>
      ),
    },
  ]
  if (canManage) {
    columns.push({
      id: 'actions',
      header: 'Acciones',
      align: 'right',
      cell: (unit) => (
        <UnitActions unit={unit} onEdit={onEdit} onDelete={onDelete} />
      ),
    })
  }
  return columns
}

function UnitCard({
  unit,
  typeName,
  canManage,
  onEdit,
  onDelete,
}: {
  unit: UnitRow
  typeName: string
  canManage: boolean
  onEdit: (unit: OrganizationalUnit) => void
  onDelete: (unit: OrganizationalUnit) => void
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div style={{ paddingLeft: indent(unit.depth) }}>
        <p className="font-medium">{unit.name}</p>
        <p className="text-xs text-muted-foreground">{typeName}</p>
      </div>
      <StatusBadge
        tone={unit.isActive ? 'success' : 'neutral'}
        className="self-start"
      >
        {unit.isActive ? 'Activa' : 'Inactiva'}
      </StatusBadge>
      {canManage ? (
        <UnitActions unit={unit} mobile onEdit={onEdit} onDelete={onDelete} />
      ) : null}
    </article>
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
  const rows = flattenTree(units)
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={rows}
          getRowId={(unit) => unit.id}
          columns={buildColumns(typeNames, canManage, onEdit, onDelete)}
        />
      </div>
      <div className="flex flex-col gap-3 lg:hidden">
        {rows.map((unit) => (
          <UnitCard
            key={unit.id}
            unit={unit}
            typeName={typeNames.get(unit.unitTypeId) ?? '—'}
            canManage={canManage}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </>
  )
}
