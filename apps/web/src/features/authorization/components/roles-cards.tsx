import { Pencil, Trash2 } from 'lucide-react'

import { StatusBadge } from '@/components/shared/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Role } from '../schemas'

function RoleCard({
  role,
  canManage,
  onEdit,
  onDelete,
}: {
  role: Role
  canManage: boolean
  onEdit: (role: Role) => void
  onDelete: (role: Role) => void
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-col gap-1">
        <p className="font-medium">{role.name}</p>
        {role.description ? (
          <p className="text-xs text-muted-foreground">{role.description}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-1">
        <Badge variant="secondary">
          {role.capabilityCodes.length} capacidades
        </Badge>
        <StatusBadge tone={role.isActive ? 'success' : 'neutral'}>
          {role.isActive ? 'Activo' : 'Inactivo'}
        </StatusBadge>
      </div>
      {canManage ? (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1"
            onClick={() => onEdit(role)}
          >
            <Pencil aria-hidden="true" />
            Editar
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1"
            onClick={() => onDelete(role)}
          >
            <Trash2 aria-hidden="true" />
            Eliminar
          </Button>
        </div>
      ) : null}
    </article>
  )
}

export function RolesCards({
  roles,
  canManage,
  onEdit,
  onDelete,
}: {
  roles: Role[]
  canManage: boolean
  onEdit: (role: Role) => void
  onDelete: (role: Role) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      {roles.map((role) => (
        <RoleCard
          key={role.id}
          role={role}
          canManage={canManage}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  )
}
