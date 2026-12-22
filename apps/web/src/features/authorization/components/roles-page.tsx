import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { authorizationKeys } from '@/lib/query-keys'
import { fetchCapabilities, fetchRoles } from '../api/authorization-api'
import type { Role } from '../schemas'
import { RoleDeleteDialog } from './role-delete-dialog'
import { RoleForm } from './role-form'
import { RolesTable } from './roles-table'

function RolesHeader({
  canManage,
  onNew,
}: {
  canManage: boolean
  onNew: () => void
}) {
  return (
    <PageHeader
      title="Roles"
      description="Roles configurables compuestos por capacidades de la aplicación."
      actions={
        canManage ? (
          <Button type="button" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nuevo rol
          </Button>
        ) : undefined
      }
    />
  )
}

export function RolesPage() {
  const { can } = useAuth()
  const canManage = can('roles.manage')
  const [form, setForm] = useState<{ role: Role | null } | null>(null)
  const [deleting, setDeleting] = useState<Role | null>(null)
  const rolesQuery = useQuery({
    queryKey: authorizationKeys.roles,
    queryFn: fetchRoles,
  })
  const capabilitiesQuery = useQuery({
    queryKey: authorizationKeys.capabilities,
    queryFn: fetchCapabilities,
  })
  const error = rolesQuery.error ?? capabilitiesQuery.error
  const loading = rolesQuery.isLoading || capabilitiesQuery.isLoading
  const roles = rolesQuery.data
  const capabilities = capabilitiesQuery.data

  return (
    <>
      <RolesHeader
        canManage={canManage}
        onNew={() => setForm({ role: null })}
      />
      {error ? <ErrorAlert error={error} /> : null}
      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Cargando roles…
        </p>
      ) : null}
      {roles ? (
        <RolesTable
          roles={roles}
          canManage={canManage}
          onEdit={(role) => setForm({ role })}
          onDelete={setDeleting}
        />
      ) : null}
      {form && capabilities ? (
        <RoleForm
          key={form.role?.id ?? 'new'}
          role={form.role}
          capabilities={capabilities}
          onClose={() => setForm(null)}
        />
      ) : null}
      <RoleDeleteDialog role={deleting} onClose={() => setDeleting(null)} />
    </>
  )
}
