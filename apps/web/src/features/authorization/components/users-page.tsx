import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { UserCog } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { authorizationKeys } from '@/lib/query-keys'
import { fetchRoles, fetchUsers } from '../api/authorization-api'
import type { User } from '../schemas'
import { ScopeDialog } from './scope-dialog'
import { UserDeleteDialog } from './user-delete-dialog'
import { UserForm } from './user-form'
import { UsersTable } from './users-table'
import { UsersToolbar } from './users-toolbar'

export type UsersPageProps = {
  page: number
  search: string
  onSearchChange: (search: string) => void
  onPageChange: (page: number) => void
}

function useUsersData(page: number, search: string) {
  const usersQuery = useQuery({
    queryKey: authorizationKeys.users(page, search),
    queryFn: () => fetchUsers({ page, pageSize: 20, search }),
    placeholderData: keepPreviousData,
  })
  const rolesQuery = useQuery({
    queryKey: authorizationKeys.roles,
    queryFn: fetchRoles,
  })
  const refetch = () => {
    void usersQuery.refetch()
    void rolesQuery.refetch()
  }
  return { usersQuery, rolesQuery, refetch }
}

function UsersFeedback({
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

function UsersResults({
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
  if (users.length === 0) {
    return (
      <EmptyState
        icon={UserCog}
        title="Sin cuentas"
        description="No hay cuentas que coincidan con la búsqueda."
      />
    )
  }
  return (
    <UsersTable
      users={users}
      canManage={canManage}
      onEdit={onEdit}
      onScope={onScope}
      onDelete={onDelete}
    />
  )
}

export function UsersPage({
  page,
  search,
  onSearchChange,
  onPageChange,
}: UsersPageProps) {
  const { can } = useAuth()
  const canManage = can('users.manage')
  const [editing, setEditing] = useState<User | null | undefined>(undefined)
  const [scopeUser, setScopeUser] = useState<User | null>(null)
  const [deleting, setDeleting] = useState<User | null>(null)
  const { usersQuery, rolesQuery, refetch } = useUsersData(page, search)

  return (
    <>
      <UsersToolbar
        canManage={canManage}
        search={search}
        onSearchChange={onSearchChange}
        onNew={() => setEditing(null)}
      />
      <UsersFeedback
        error={usersQuery.error ?? rolesQuery.error}
        loading={usersQuery.isLoading}
        onRetry={refetch}
      />
      {usersQuery.data ? (
        <>
          <UsersResults
            users={usersQuery.data.items}
            canManage={canManage}
            onEdit={setEditing}
            onScope={setScopeUser}
            onDelete={setDeleting}
          />
          <PaginationControls
            page={page}
            pageSize={usersQuery.data.pageSize}
            total={usersQuery.data.total}
            onPageChange={onPageChange}
          />
        </>
      ) : null}
      {editing !== undefined && rolesQuery.data ? (
        <UserForm
          key={editing?.id ?? 'new'}
          user={editing ?? null}
          roles={rolesQuery.data}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
      <ScopeDialog user={scopeUser} onClose={() => setScopeUser(null)} />
      <UserDeleteDialog user={deleting} onClose={() => setDeleting(null)} />
    </>
  )
}
