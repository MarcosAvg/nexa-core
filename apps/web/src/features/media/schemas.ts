import { z } from 'zod'

import { csvListParam } from '@/lib/search-params'

export const mediaTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  color: z.string(),
  sortOrder: z.number().nullable().optional(),
  isActive: z.boolean(),
  buildingIds: z.array(z.string()),
  floorIds: z.array(z.string()),
  specialAccessIds: z.array(z.string()),
  requiresProgramming: z.boolean(),
  requiresResponsiva: z.boolean(),
  requiresIdentifier: z.boolean(),
})

export const mediaTypesResponseSchema = z.object({
  items: z.array(mediaTypeSchema),
})

export const mediaSchema = z.object({
  id: z.string(),
  mediaTypeId: z.string(),
  mediaTypeName: z.string(),
  mediaTypeColor: z.string(),
  identifier: z.string().nullable(),
  status: z.string(),
  typeBuildingIds: z.array(z.string()),
  requiresProgramming: z.boolean(),
  requiresResponsiva: z.boolean(),
  requiresIdentifier: z.boolean(),
  assignedPersonId: z.string().nullable(),
  assignedPersonName: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const mediaPageSchema = z.object({
  items: z.array(mediaSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

export const mediaLookupResponseSchema = z.object({
  media: mediaSchema.nullable(),
})

export const mediaCreateAndAssignResponseSchema = z.object({
  media: mediaSchema,
})

const assignmentOriginSchema = z.enum(['assignment', 'replacement'])

const assignmentHistorySchema = z.object({
  id: z.string(),
  mediaId: z.string(),
  personId: z.string(),
  personName: z.string(),
  origin: assignmentOriginSchema,
  assignedAt: z.string(),
  programmedAt: z.string().nullable(),
  deliveredAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  endReason: z.string().nullable(),
})

export const assignmentHistoryResponseSchema = z.object({
  items: z.array(assignmentHistorySchema),
})

export const replaceMediaResultSchema = z.object({
  oldAssignmentId: z.string(),
  newAssignmentId: z.string(),
})

export const mediaSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  status: csvListParam(
    z.enum(['available', 'assigned', 'delivered', 'blocked', 'retired']),
  ),
  mediaTypeId: csvListParam(z.string()),
  buildingId: csvListParam(z.string()),
  search: z.string().max(120).catch('').default(''),
  organizationalUnitId: csvListParam(z.string()),
  detailId: z.string().catch('').default(''),
})

export type MediaType = z.infer<typeof mediaTypeSchema>
export type Media = z.infer<typeof mediaSchema>
export type MediaPage = z.infer<typeof mediaPageSchema>
export type AssignmentHistory = z.infer<typeof assignmentHistorySchema>
export type MediaSearch = z.infer<typeof mediaSearchSchema>
