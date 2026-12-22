import { z } from 'zod'

import { CAPABILITIES } from './capabilities.js'

const email = z.string().trim().toLowerCase().email().max(254)
const fullName = z.string().trim().min(1).max(160)
const capabilityCode = z.enum(CAPABILITIES)

export const roleCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  capabilityCodes: z.array(capabilityCode).default([]),
})

export const roleUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
  capabilityCodes: z.array(capabilityCode).optional(),
})

export function userCreateSchema(passwordMinLength: number) {
  return z.object({
    email,
    fullName,
    password: z.string().min(passwordMinLength).max(256),
    roleId: z.string().uuid(),
    hasGlobalScope: z.boolean().default(false),
  })
}

export function userUpdateSchema(passwordMinLength: number) {
  return z.object({
    email: email.optional(),
    fullName: fullName.optional(),
    password: z.string().min(passwordMinLength).max(256).optional(),
    roleId: z.string().uuid().optional(),
    isActive: z.boolean().optional(),
    hasGlobalScope: z.boolean().optional(),
  })
}

const scopeEntrySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('location'), id: z.string().uuid() }),
  z.object({ kind: z.literal('organizational'), id: z.string().uuid() }),
])

export const scopeReplaceSchema = z.object({
  entries: z.array(scopeEntrySchema).max(500),
})

export const usersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
})

export type RoleCreateInput = z.infer<typeof roleCreateSchema>
export type RoleUpdateInput = z.infer<typeof roleUpdateSchema>
export type ScopeEntryInput = z.infer<typeof scopeEntrySchema>
export type UserCreateInput = z.infer<ReturnType<typeof userCreateSchema>>
export type UserUpdateInput = z.infer<ReturnType<typeof userUpdateSchema>>
export type UsersQuery = z.infer<typeof usersQuerySchema>
