import { z } from 'zod'

export const semanticKinds = [
  'building',
  'floor',
  'special_access',
  'other_area',
] as const

export type SemanticKind = (typeof semanticKinds)[number]

export const locationTypeSchema = z.object({
  id: z.string(),
  semanticKind: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
})

export const locationNodeSchema = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  nodeTypeId: z.string(),
  semanticKind: z.string(),
  name: z.string(),
  hasAccessControl: z.boolean(),
  isActive: z.boolean(),
})

export const orgTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
})

export const organizationalUnitSchema = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  unitTypeId: z.string(),
  name: z.string(),
  isActive: z.boolean(),
})

const listResponse = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item) })

export const locationTypesResponseSchema = listResponse(locationTypeSchema)
export const locationNodesResponseSchema = listResponse(locationNodeSchema)
export const orgTypesResponseSchema = listResponse(orgTypeSchema)
export const organizationalUnitsResponseSchema = listResponse(
  organizationalUnitSchema,
)

export type LocationType = z.infer<typeof locationTypeSchema>
export type LocationNode = z.infer<typeof locationNodeSchema>
export type OrgType = z.infer<typeof orgTypeSchema>
export type OrganizationalUnit = z.infer<typeof organizationalUnitSchema>
