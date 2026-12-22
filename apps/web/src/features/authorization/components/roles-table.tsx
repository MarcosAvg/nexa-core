import { Pencil, Trash2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Role } from '../schemas'

function RoleRow({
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
    <tr className="border-t">
      <td className="px-3 py-2">
        <p className="font-medium">{role.name}</p>
        {role.description ? (
          <p className="text-xs text-muted-foreground">{role.description}</p>
        ) : null}
      </td>
      <td className="px-3 py-2">
        <Badge variant="secondary">
          {role.capabilityCodes.length} capacidades
        </Badge>
      </td>
      <td className="px-3 py-2">
        <Badge variant={role.isActive ? 'default' : 'outline'}>
          {role.isActive ? 'Activo' : 'Inactivo'}
        </Badge>
      </td>
      {canManage ? (
        <td className="px-3 py-2">
          <div className="flex gap-2">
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
        </td>
      ) : null}
    </tr>
  )
}

export function RolesTable({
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
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Rol</th>
            <th className="px-3 py-2 font-medium">Capacidades</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            {canManage ? (
              <th className="px-3 py-2 font-medium">Acciones</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {roles.map((role) => (
            <RoleRow
              key={role.id}
              role={role}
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
