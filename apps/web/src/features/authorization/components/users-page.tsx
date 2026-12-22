import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { useAuth } from '@/features/auth'
import { authorizationKeys } from '@/lib/query-keys'
import { fetchRoles, fetchUsers } from '../api/authorization-api'
import type { User } from '../schemas'
import { ScopeDialog } from './scope-dialog'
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
  return { usersQuery, rolesQuery }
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
  const { usersQuery, rolesQuery } = useUsersData(page, search)

  return (
    <>
      <UsersToolbar
        canManage={canManage}
        search={search}
        onSearchChange={onSearchChange}
        onNew={() => setEditing(null)}
      />
      {usersQuery.error ? <ErrorAlert error={usersQuery.error} /> : null}
      {rolesQuery.error ? <ErrorAlert error={rolesQuery.error} /> : null}
      {usersQuery.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Cargando cuentas…
        </p>
      ) : null}
      {usersQuery.data ? (
        <>
          <UsersTable
            users={usersQuery.data.items}
            canManage={canManage}
            onEdit={setEditing}
            onScope={setScopeUser}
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
    </>
  )
}
