import { MapPin, Pencil, Trash2 } from 'lucide-react'

import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { StatusBadge } from '@/components/shared/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { User } from '../schemas'
import { UsersCards } from './users-cards'

type TableProps = {
  users: User[]
  canManage: boolean
  onEdit: (user: User) => void
  onScope: (user: User) => void
  onDelete: (user: User) => void
}

function UserAccountCell({ user }: { user: User }) {
  return (
    <div>
      <p className="font-medium">{user.fullName}</p>
      <p className="text-xs text-muted-foreground">{user.email}</p>
    </div>
  )
}

function UserActionsCell({
  user,
  canManage,
  onEdit,
  onScope,
  onDelete,
}: {
  user: User
  canManage: boolean
  onEdit: TableProps['onEdit']
  onScope: TableProps['onScope']
  onDelete: TableProps['onDelete']
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onScope(user)}
      >
        <MapPin aria-hidden="true" />
        Alcance
      </Button>
      {canManage ? (
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEdit(user)}
          >
            <Pencil aria-hidden="true" />
            Editar
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDelete(user)}
          >
            <Trash2 aria-hidden="true" />
            Eliminar
          </Button>
        </>
      ) : null}
    </div>
  )
}

function buildColumns({
  canManage,
  onEdit,
  onScope,
  onDelete,
}: Omit<TableProps, 'users'>): Array<DataTableColumn<User>> {
  return [
    {
      id: 'account',
      header: 'Cuenta',
      cell: (user) => <UserAccountCell user={user} />,
    },
    { id: 'role', header: 'Rol', cell: (user) => user.roleName ?? 'Sin rol' },
    {
      id: 'status',
      header: 'Estado',
      cell: (user) => (
        <StatusBadge tone={user.isActive ? 'success' : 'neutral'}>
          {user.isActive ? 'Activa' : 'Inactiva'}
        </StatusBadge>
      ),
    },
    {
      id: 'scope',
      header: 'Alcance',
      hideBelow: 'xl',
      cell: (user) => (
        <Badge variant={user.hasGlobalScope ? 'secondary' : 'outline'}>
          {user.hasGlobalScope ? 'Global' : 'Por usuario'}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'Acciones',
      align: 'right',
      cell: (user) => (
        <UserActionsCell
          user={user}
          canManage={canManage}
          onEdit={onEdit}
          onScope={onScope}
          onDelete={onDelete}
        />
      ),
    },
  ]
}

export function UsersTable(props: TableProps) {
  const { users, canManage, onEdit, onScope, onDelete } = props
  const columns = buildColumns({ canManage, onEdit, onScope, onDelete })
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={users}
          getRowId={(user) => user.id}
          columns={columns}
        />
      </div>
      <div className="lg:hidden">
        <UsersCards {...props} />
      </div>
    </>
  )
}
