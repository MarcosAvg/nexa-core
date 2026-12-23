import { z } from 'zod'

const locationNodeSchema = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  nodeTypeId: z.string(),
  semanticKind: z.string(),
  name: z.string(),
  hasAccessControl: z.boolean(),
  isActive: z.boolean(),
})

export const floorSchema = z.object({
  id: z.string(),
  buildingId: z.string(),
  name: z.string(),
  sortOrder: z.number().nullable(),
  isActive: z.boolean(),
})

export const buildingSchema = z.object({
  id: z.string(),
  name: z.string(),
  sortOrder: z.number().nullable(),
  isActive: z.boolean(),
  floors: z.array(floorSchema),
  specialAccesses: z.array(floorSchema),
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

export const scheduleSchema = z.object({
  id: z.string(),
  name: z.string(),
  days: z.array(z.number()),
})

const listResponse = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item) })

export const locationNodesResponseSchema = listResponse(locationNodeSchema)
export const buildingsResponseSchema = listResponse(buildingSchema)
export const orgTypesResponseSchema = listResponse(orgTypeSchema)
export const organizationalUnitsResponseSchema = listResponse(
  organizationalUnitSchema,
)
export const schedulesResponseSchema = listResponse(scheduleSchema)

export type LocationNode = z.infer<typeof locationNodeSchema>
export type Building = z.infer<typeof buildingSchema>
export type Floor = z.infer<typeof floorSchema>
export type SpecialAccess = Floor
export type OrgType = z.infer<typeof orgTypeSchema>
export type OrganizationalUnit = z.infer<typeof organizationalUnitSchema>
export type Schedule = z.infer<typeof scheduleSchema>
