import { Pencil, Trash2 } from 'lucide-react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { flattenTree } from '@/lib/tree'
import type { OrganizationalUnit } from '../schemas'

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
  canManage,
  onEdit,
  onDelete,
}: {
  unit: UnitRow
  canManage: boolean
  onEdit: (unit: OrganizationalUnit) => void
  onDelete: (unit: OrganizationalUnit) => void
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div style={{ paddingLeft: indent(unit.depth) }}>
        <p className="font-medium">{unit.name}</p>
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
  canManage,
  onEdit,
  onDelete,
}: {
  units: OrganizationalUnit[]
  canManage: boolean
  onEdit: (unit: OrganizationalUnit) => void
  onDelete: (unit: OrganizationalUnit) => void
}) {
  const rows = flattenTree(units)
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={rows}
          getRowId={(unit) => unit.id}
          columns={buildColumns(canManage, onEdit, onDelete)}
        />
      </div>
      <div className="flex flex-col gap-3 lg:hidden">
        {rows.map((unit) => (
          <UnitCard
            key={unit.id}
            unit={unit}
            canManage={canManage}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </>
  )
}
