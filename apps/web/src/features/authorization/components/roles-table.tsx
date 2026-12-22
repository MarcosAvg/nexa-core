import { Pencil, Trash2 } from 'lucide-react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { StatusBadge } from '@/components/shared/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Role } from '../schemas'
import { RolesCards } from './roles-cards'

type RolesTableProps = {
  roles: Role[]
  canManage: boolean
  onEdit: (role: Role) => void
  onDelete: (role: Role) => void
}

function RoleNameCell({ role }: { role: Role }) {
  return (
    <div>
      <p className="font-medium">{role.name}</p>
      {role.description ? (
        <p className="text-xs text-muted-foreground">{role.description}</p>
      ) : null}
    </div>
  )
}

function RoleActionsCell({
  role,
  onEdit,
  onDelete,
}: {
  role: Role
  onEdit: RolesTableProps['onEdit']
  onDelete: RolesTableProps['onDelete']
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onEdit(role)}
      >
        <Pencil aria-hidden="true" />
        Editar
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onDelete(role)}
      >
        <Trash2 aria-hidden="true" />
        Eliminar
      </Button>
    </div>
  )
}

function buildColumns(
  canManage: boolean,
  onEdit: RolesTableProps['onEdit'],
  onDelete: RolesTableProps['onDelete'],
): Array<DataTableColumn<Role>> {
  const columns: Array<DataTableColumn<Role>> = [
    {
      id: 'role',
      header: 'Rol',
      cell: (role) => <RoleNameCell role={role} />,
    },
    {
      id: 'capabilities',
      header: 'Capacidades',
      cell: (role) => (
        <Badge variant="secondary">
          {role.capabilityCodes.length} capacidades
        </Badge>
      ),
    },
    {
      id: 'status',
      header: 'Estado',
      cell: (role) => (
        <StatusBadge tone={role.isActive ? 'success' : 'neutral'}>
          {role.isActive ? 'Activo' : 'Inactivo'}
        </StatusBadge>
      ),
    },
  ]
  if (canManage) {
    columns.push({
      id: 'actions',
      header: 'Acciones',
      align: 'right',
      cell: (role) => (
        <RoleActionsCell role={role} onEdit={onEdit} onDelete={onDelete} />
      ),
    })
  }
  return columns
}

export function RolesTable(props: RolesTableProps) {
  const { roles, canManage } = props
  const columns = buildColumns(canManage, props.onEdit, props.onDelete)
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={roles}
          getRowId={(role) => role.id}
          columns={columns}
        />
      </div>
      <div className="lg:hidden">
        <RolesCards {...props} />
      </div>
    </>
  )
}
