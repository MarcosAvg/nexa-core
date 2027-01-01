import { apiFetch } from '@/lib/api-client'
import {
  capabilitiesResponseSchema,
  roleSchema,
  rolesResponseSchema,
  scopeResponseSchema,
  userSchema,
  usersResponseSchema,
  type CapabilityDto,
  type Role,
  type RoleFormValues,
  type ScopeEntry,
  type User,
} from '../schemas'

export type Paginated<T> = {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export async function fetchCapabilities(): Promise<CapabilityDto[]> {
  const data = await apiFetch<unknown>('/api/capabilities')
  return capabilitiesResponseSchema.parse(data).items
}

export async function fetchRoles(): Promise<Role[]> {
  const data = await apiFetch<unknown>('/api/roles?page=1&pageSize=100')
  return rolesResponseSchema.parse(data).items
}

export async function createRole(values: RoleFormValues): Promise<Role> {
  const data = await apiFetch<unknown>('/api/roles', {
    method: 'POST',
    body: JSON.stringify(values),
  })
  return roleSchema.parse(data)
}

export async function updateRole(
  id: string,
  values: RoleFormValues,
): Promise<Role> {
  const data = await apiFetch<unknown>(`/api/roles/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(values),
  })
  return roleSchema.parse(data)
}

export async function deleteRole(id: string): Promise<void> {
  await apiFetch<void>(`/api/roles/${id}`, { method: 'DELETE' })
}

export async function fetchUsers(input: {
  page: number
  pageSize?: number
  search?: string
}): Promise<Paginated<User>> {
  const params = new URLSearchParams({
    page: String(input.page),
    pageSize: String(input.pageSize ?? 20),
  })
  if (input.search) params.set('search', input.search)
  const data = await apiFetch<unknown>(`/api/users?${params.toString()}`)
  return usersResponseSchema.parse(data)
}

export async function fetchUserOptions(): Promise<
  Array<{ id: string; fullName: string; email: string }>
> {
  const page = await fetchUsers({ page: 1, pageSize: 100 })
  return page.items.map((user) => ({
    id: user.id,
    fullName: user.fullName,
    email: user.email,
  }))
}

export type UserCreatePayload = {
  email: string
  fullName: string
  password: string
  roleId: string
  hasGlobalScope: boolean
}

export async function createUser(payload: UserCreatePayload): Promise<User> {
  const data = await apiFetch<unknown>('/api/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return userSchema.parse(data)
}

export type UserUpdatePayload = {
  email?: string
  fullName?: string
  password?: string
  roleId?: string
  isActive?: boolean
  hasGlobalScope?: boolean
}

export async function updateUser(
  id: string,
  payload: UserUpdatePayload,
): Promise<User> {
  const data = await apiFetch<unknown>(`/api/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  return userSchema.parse(data)
}

export async function deleteUser(id: string): Promise<void> {
  await apiFetch<void>(`/api/users/${id}`, { method: 'DELETE' })
}

export async function fetchUserScope(userId: string): Promise<ScopeEntry[]> {
  const data = await apiFetch<unknown>(`/api/users/${userId}/scope`)
  return scopeResponseSchema.parse(data).entries
}

export async function replaceUserScope(
  userId: string,
  entries: ScopeEntry[],
): Promise<ScopeEntry[]> {
  const data = await apiFetch<unknown>(`/api/users/${userId}/scope`, {
    method: 'PUT',
    body: JSON.stringify({ entries }),
  })
  return scopeResponseSchema.parse(data).entries
}
