import { z } from 'zod'

import { ApiError, apiFetch } from '@/lib/api-client'
import { authUserSchema } from '../schemas'
import type { LoginInput, SetupInput } from '../schemas'

export type AuthUser = z.infer<typeof authUserSchema>

const authResponseSchema = z.object({ user: authUserSchema })

export type SetupStatus = { required: boolean }

export async function fetchSetupStatus(): Promise<SetupStatus> {
  return apiFetch<SetupStatus>('/api/setup/status')
}

export async function fetchSession(): Promise<AuthUser | null> {
  try {
    const data = await apiFetch<unknown>('/api/auth/me')
    return authResponseSchema.parse(data).user
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export async function setupAdmin(input: SetupInput): Promise<AuthUser> {
  const data = await apiFetch<unknown>('/api/setup', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return authResponseSchema.parse(data).user
}

export async function signIn(input: LoginInput): Promise<AuthUser> {
  const data = await apiFetch<unknown>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return authResponseSchema.parse(data).user
}

export async function signOut(): Promise<void> {
  await apiFetch<void>('/api/auth/logout', { method: 'POST' })
}
