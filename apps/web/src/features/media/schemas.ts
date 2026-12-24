import { z } from 'zod'

export const mediaTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  color: z.string(),
  isActive: z.boolean(),
  buildingIds: z.array(z.string()),
  hasFloors: z.boolean(),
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
  hasFloors: z.boolean(),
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

const pendingDeliveryItemSchema = z.object({
  assignmentId: z.string(),
  mediaId: z.string(),
  identifier: z.string().nullable(),
  mediaTypeId: z.string(),
  mediaTypeName: z.string(),
  mediaTypeColor: z.string(),
  personId: z.string(),
  personName: z.string(),
  origin: assignmentOriginSchema,
  assignedAt: z.string(),
  programmedAt: z.string().nullable(),
  requiresProgramming: z.boolean(),
  requiresResponsiva: z.boolean(),
})

export const pendingDeliveryPageSchema = z.object({
  items: z.array(pendingDeliveryItemSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

export const replaceMediaResultSchema = z.object({
  oldAssignmentId: z.string(),
  newAssignmentId: z.string(),
})

export const mediaSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  view: z
    .enum(['inventory', 'pending'])
    .catch('inventory')
    .default('inventory'),
  status: z
    .enum(['', 'available', 'assigned', 'delivered', 'blocked', 'retired'])
    .catch('')
    .default(''),
  mediaTypeId: z.string().catch('').default(''),
  buildingId: z.string().catch('').default(''),
  search: z.string().max(120).catch('').default(''),
  organizationalUnitId: z.string().catch('').default(''),
  origin: z.enum(['', 'assignment', 'replacement']).catch('').default(''),
  detailId: z.string().catch('').default(''),
})

export type MediaType = z.infer<typeof mediaTypeSchema>
export type Media = z.infer<typeof mediaSchema>
export type MediaPage = z.infer<typeof mediaPageSchema>
export type AssignmentHistory = z.infer<typeof assignmentHistorySchema>
export type PendingDeliveryItem = z.infer<typeof pendingDeliveryItemSchema>
export type PendingDeliveryPage = z.infer<typeof pendingDeliveryPageSchema>
export type MediaSearch = z.infer<typeof mediaSearchSchema>
