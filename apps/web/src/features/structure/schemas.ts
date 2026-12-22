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

const organizationalUnitSchema = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  unitTypeId: z.string(),
  name: z.string(),
  isActive: z.boolean(),
})

export const locationNodesResponseSchema = z.object({
  items: z.array(locationNodeSchema),
})

export const organizationalUnitsResponseSchema = z.object({
  items: z.array(organizationalUnitSchema),
})

export type LocationNode = z.infer<typeof locationNodeSchema>
export type OrganizationalUnit = z.infer<typeof organizationalUnitSchema>
