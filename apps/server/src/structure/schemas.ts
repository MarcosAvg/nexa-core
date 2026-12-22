import { z } from 'zod'

const name = z.string().trim().min(1).max(160)
const description = z.string().trim().max(500).nullable().optional()

export const locationTypeCreateSchema = z.object({
  semanticKind: z.enum(['building', 'floor', 'special_access', 'other_area']),
  name,
  description,
})

export const locationTypeUpdateSchema = z.object({
  name: name.optional(),
  description,
  isActive: z.boolean().optional(),
})

export const locationNodeCreateSchema = z.object({
  nodeTypeId: z.string().uuid(),
  name,
  parentId: z.string().uuid().nullable().optional(),
  hasAccessControl: z.boolean().default(false),
})

export const locationNodeUpdateSchema = z.object({
  nodeTypeId: z.string().uuid().optional(),
  name: name.optional(),
  parentId: z.string().uuid().nullable().optional(),
  hasAccessControl: z.boolean().optional(),
  isActive: z.boolean().optional(),
})

export const orgTypeCreateSchema = z.object({ name, description })
export const orgTypeUpdateSchema = z.object({
  name: name.optional(),
  description,
  isActive: z.boolean().optional(),
})

export const orgUnitCreateSchema = z.object({
  unitTypeId: z.string().uuid(),
  name,
  parentId: z.string().uuid().nullable().optional(),
})

export const orgUnitUpdateSchema = z.object({
  unitTypeId: z.string().uuid().optional(),
  name: name.optional(),
  parentId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
})

export type LocationTypeCreateInput = z.infer<typeof locationTypeCreateSchema>
export type LocationTypeUpdateInput = z.infer<typeof locationTypeUpdateSchema>
export type LocationNodeCreateInput = z.infer<typeof locationNodeCreateSchema>
export type LocationNodeUpdateInput = z.infer<typeof locationNodeUpdateSchema>
export type OrgTypeCreateInput = z.infer<typeof orgTypeCreateSchema>
export type OrgTypeUpdateInput = z.infer<typeof orgTypeUpdateSchema>
export type OrgUnitCreateInput = z.infer<typeof orgUnitCreateSchema>
export type OrgUnitUpdateInput = z.infer<typeof orgUnitUpdateSchema>
