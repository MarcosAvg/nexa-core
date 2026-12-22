import { z } from 'zod'

import { CAPABILITIES } from '@/features/auth'

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Ingresa el correo')
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Correo inválido')
const capabilityCode = z.enum(CAPABILITIES)

const paginated = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
  })

const capabilityDtoSchema = z.object({
  code: capabilityCode,
  description: z.string(),
})

export const capabilitiesResponseSchema = z.object({
  items: z.array(capabilityDtoSchema),
})

export const roleSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  capabilityCodes: z.array(capabilityCode),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const rolesResponseSchema = paginated(roleSchema)

export const roleFormSchema = z.object({
  name: z.string().trim().min(1, 'Ingresa el nombre').max(120),
  description: z.string().trim().max(500).optional(),
  capabilityCodes: z.array(capabilityCode),
})

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  fullName: z.string(),
  isActive: z.boolean(),
  roleId: z.string().nullable(),
  roleName: z.string().nullable(),
  hasGlobalScope: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const usersResponseSchema = paginated(userSchema)

const userBaseForm = {
  fullName: z.string().trim().min(1, 'Ingresa el nombre').max(160),
  email,
  roleId: z.string().uuid('Selecciona un rol'),
  hasGlobalScope: z.boolean(),
  isActive: z.boolean(),
}

export const userCreateFormSchema = z.object({
  ...userBaseForm,
  password: z.string().min(12, 'Usa al menos 12 caracteres').max(256),
})

export const userEditFormSchema = z.object({
  ...userBaseForm,
  password: z
    .string()
    .refine(
      (value) => value === '' || (value.length >= 12 && value.length <= 256),
      'Usa al menos 12 caracteres o déjala vacía',
    ),
})

const scopeEntrySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('location'), id: z.string() }),
  z.object({ kind: z.literal('organizational'), id: z.string() }),
])

export const scopeResponseSchema = z.object({
  entries: z.array(scopeEntrySchema),
})

export const usersSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  search: z.string().trim().max(120).catch('').default(''),
})

export type CapabilityDto = z.infer<typeof capabilityDtoSchema>
export type Role = z.infer<typeof roleSchema>
export type RoleFormValues = z.infer<typeof roleFormSchema>
export type User = z.infer<typeof userSchema>
export type UserFormValues = z.infer<typeof userEditFormSchema>
export type ScopeEntry = z.infer<typeof scopeEntrySchema>
