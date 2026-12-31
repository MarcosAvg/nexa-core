import { z } from 'zod'

const assignmentOriginSchema = z.enum(['assignment', 'replacement'])

const pendingDeliveryEntrySchema = z.object({
  assignmentId: z.string(),
  mediaId: z.string(),
  identifier: z.string().nullable(),
  mediaTypeId: z.string(),
  mediaTypeName: z.string(),
  mediaTypeColor: z.string(),
  origin: assignmentOriginSchema,
  assignedAt: z.string(),
  programmedAt: z.string().nullable(),
  requiresProgramming: z.boolean(),
  requiresResponsiva: z.boolean(),
})

const pendingDeliveryPersonSchema = z.object({
  personId: z.string(),
  personName: z.string(),
  employeeNumber: z.string().nullable(),
  unitName: z.string().nullable(),
  position: z.string(),
  areaTeam: z.string(),
  email: z.string().nullable(),
  buildingName: z.string().nullable(),
  floorName: z.string().nullable(),
  scheduleStartTime: z.string(),
  scheduleEndTime: z.string(),
  pendingCount: z.number(),
  deliveries: z.array(pendingDeliveryEntrySchema),
})

export const pendingDeliveriesPageSchema = z.object({
  items: z.array(pendingDeliveryPersonSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})

export const deliverySearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  search: z.string().max(120).catch('').default(''),
  mediaTypeId: z.string().catch('').default(''),
  origin: z.enum(['', 'assignment', 'replacement']).catch('').default(''),
})

export type PendingDeliveryEntry = z.infer<typeof pendingDeliveryEntrySchema>
export type PendingDeliveryPerson = z.infer<typeof pendingDeliveryPersonSchema>
export type PendingDeliveriesPage = z.infer<typeof pendingDeliveriesPageSchema>
export type DeliverySearch = z.infer<typeof deliverySearchSchema>
