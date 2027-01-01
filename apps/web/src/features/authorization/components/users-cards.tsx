import { MapPin, Pencil, Trash2 } from 'lucide-react'

import { StatusBadge } from '@/components/shared/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { User } from '../schemas'

type CardProps = {
  user: User
  canManage: boolean
  onEdit: (user: User) => void
  onScope: (user: User) => void
  onDelete: (user: User) => void
}

function UserCard({ user, canManage, onEdit, onScope, onDelete }: CardProps) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-col gap-1">
        <p className="font-medium">{user.fullName}</p>
        <p className="text-xs text-muted-foreground">{user.email}</p>
      </div>
      <p className="text-sm">{user.roleName ?? 'Sin rol'}</p>
      <div className="flex flex-wrap gap-1">
        <StatusBadge tone={user.isActive ? 'success' : 'neutral'}>
          {user.isActive ? 'Activa' : 'Inactiva'}
        </StatusBadge>
        <Badge variant={user.hasGlobalScope ? 'secondary' : 'outline'}>
          {user.hasGlobalScope ? 'Global' : 'Por usuario'}
        </Badge>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 flex-1"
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
              className="min-h-11 flex-1"
              onClick={() => onEdit(user)}
            >
              <Pencil aria-hidden="true" />
              Editar
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1"
              onClick={() => onDelete(user)}
            >
              <Trash2 aria-hidden="true" />
              Eliminar
            </Button>
          </>
        ) : null}
      </div>
    </article>
  )
}

export function UsersCards({
  users,
  canManage,
  onEdit,
  onScope,
  onDelete,
}: {
  users: User[]
  canManage: boolean
  onEdit: (user: User) => void
  onScope: (user: User) => void
  onDelete: (user: User) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      {users.map((user) => (
        <UserCard
          key={user.id}
          user={user}
          canManage={canManage}
          onEdit={onEdit}
          onScope={onScope}
          onDelete={onDelete}
        />
      ))}
    </div>
  )
}
