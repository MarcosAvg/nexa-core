import { z } from 'zod'

export const mediaTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
})

export const mediaTypesResponseSchema = z.object({
  items: z.array(mediaTypeSchema),
})

export const mediaSchema = z.object({
  id: z.string(),
  mediaTypeId: z.string(),
  mediaTypeName: z.string(),
  identifier: z.string().nullable(),
  status: z.string(),
  notes: z.string().nullable(),
  permissionNodeIds: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const mediaPageSchema = z.object({
  items: z.array(mediaSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

const assignmentHistorySchema = z.object({
  id: z.string(),
  mediaId: z.string(),
  personId: z.string(),
  personName: z.string(),
  assignedAt: z.string(),
  deliveredAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  endReason: z.string().nullable(),
})

export const assignmentHistoryResponseSchema = z.object({
  items: z.array(assignmentHistorySchema),
})

export const mediaSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  status: z
    .enum(['', 'available', 'assigned', 'delivered', 'blocked', 'retired'])
    .catch('')
    .default(''),
  mediaTypeId: z.string().catch('').default(''),
  buildingNodeId: z.string().catch('').default(''),
})

export type MediaType = z.infer<typeof mediaTypeSchema>
export type Media = z.infer<typeof mediaSchema>
export type MediaPage = z.infer<typeof mediaPageSchema>
export type AssignmentHistory = z.infer<typeof assignmentHistorySchema>
export type MediaSearch = z.infer<typeof mediaSearchSchema>

export type MediaOption = {
  id: string
  identifier: string | null
  mediaTypeName: string
  status: string
}
