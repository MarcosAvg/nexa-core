import { MapPin, Pencil } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { User } from '../schemas'

function UserRow({
  user,
  canManage,
  onEdit,
  onScope,
}: {
  user: User
  canManage: boolean
  onEdit: (user: User) => void
  onScope: (user: User) => void
}) {
  return (
    <tr className="border-t">
      <td className="px-3 py-2">
        <p className="font-medium">{user.fullName}</p>
        <p className="text-xs text-muted-foreground">{user.email}</p>
      </td>
      <td className="px-3 py-2">{user.roleName ?? 'Sin rol'}</td>
      <td className="px-3 py-2">
        <Badge variant={user.isActive ? 'default' : 'outline'}>
          {user.isActive ? 'Activa' : 'Inactiva'}
        </Badge>
      </td>
      <td className="px-3 py-2">
        <Badge variant={user.hasGlobalScope ? 'secondary' : 'outline'}>
          {user.hasGlobalScope ? 'Global' : 'Por usuario'}
        </Badge>
      </td>
      <td className="px-3 py-2">
        <div className="flex flex-wrap gap-2">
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEdit(user)}
            >
              <Pencil aria-hidden="true" />
              Editar
            </Button>
          ) : null}
        </div>
      </td>
    </tr>
  )
}

export function UsersTable({
  users,
  canManage,
  onEdit,
  onScope,
}: {
  users: User[]
  canManage: boolean
  onEdit: (user: User) => void
  onScope: (user: User) => void
}) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Cuenta</th>
            <th className="px-3 py-2 font-medium">Rol</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            <th className="px-3 py-2 font-medium">Alcance</th>
            <th className="px-3 py-2 font-medium">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              canManage={canManage}
              onEdit={onEdit}
              onScope={onScope}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
