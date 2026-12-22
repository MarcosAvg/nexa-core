import { useQuery } from '@tanstack/react-query'
import { Plus, ShieldCheck } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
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
          <Button type="button" className="min-h-11" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nuevo rol
          </Button>
        ) : undefined
      }
    />
  )
}

function RolesFeedback({
  error,
  loading,
  onRetry,
}: {
  error: unknown
  loading: boolean
  onRetry: () => void
}) {
  if (error) {
    return (
      <ErrorAlert
        error={error}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={onRetry}
          >
            Reintentar
          </Button>
        }
      />
    )
  }
  return loading ? <LoadingList /> : null
}

function RolesContent({
  roles,
  canManage,
  onEdit,
  onDelete,
}: {
  roles: Role[] | undefined
  canManage: boolean
  onEdit: (role: Role) => void
  onDelete: (role: Role) => void
}) {
  if (!roles) return null
  if (roles.length === 0) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Sin roles"
        description="Crea un rol para agrupar capacidades de la aplicación."
      />
    )
  }
  return (
    <RolesTable
      roles={roles}
      canManage={canManage}
      onEdit={onEdit}
      onDelete={onDelete}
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
  const refetch = () => {
    void rolesQuery.refetch()
    void capabilitiesQuery.refetch()
  }
  const loading = rolesQuery.isLoading || capabilitiesQuery.isLoading

  return (
    <>
      <RolesHeader
        canManage={canManage}
        onNew={() => setForm({ role: null })}
      />
      <RolesFeedback
        error={rolesQuery.error ?? capabilitiesQuery.error}
        loading={loading}
        onRetry={refetch}
      />
      <RolesContent
        roles={rolesQuery.data}
        canManage={canManage}
        onEdit={(role) => setForm({ role })}
        onDelete={setDeleting}
      />
      {form && capabilitiesQuery.data ? (
        <RoleForm
          key={form.role?.id ?? 'new'}
          role={form.role}
          capabilities={capabilitiesQuery.data}
          onClose={() => setForm(null)}
        />
      ) : null}
      <RoleDeleteDialog role={deleting} onClose={() => setDeleting(null)} />
    </>
  )
}
