import { ApiError, apiFetch } from '@/lib/api-client'
import type { LoginInput, SetupInput } from '../schemas'

export type AuthUser = {
  id: string
  email: string
  fullName: string
}

export type SetupStatus = { required: boolean }

export async function fetchSetupStatus(): Promise<SetupStatus> {
  return apiFetch<SetupStatus>('/api/setup/status')
}

export async function fetchSession(): Promise<AuthUser | null> {
  try {
    const data = await apiFetch<{ user: AuthUser }>('/api/auth/me')
    return data.user
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export async function setupAdmin(input: SetupInput): Promise<AuthUser> {
  const data = await apiFetch<{ user: AuthUser }>('/api/setup', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return data.user
}

export async function signIn(input: LoginInput): Promise<AuthUser> {
  const data = await apiFetch<{ user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return data.user
}

export async function signOut(): Promise<void> {
  await apiFetch<void>('/api/auth/logout', { method: 'POST' })
}
