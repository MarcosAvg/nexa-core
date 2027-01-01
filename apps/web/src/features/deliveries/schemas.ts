import { z } from 'zod'

import { csvListParam } from '@/lib/search-params'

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
  mediaTypeId: csvListParam(z.string()),
  origin: csvListParam(z.enum(['assignment', 'replacement'])),
  step: csvListParam(z.enum(['program', 'responsiva', 'deliver'])),
  organizationalUnitId: csvListParam(z.string()),
  buildingId: csvListParam(z.string()),
  baseFloorId: csvListParam(z.string()),
})

export type PendingDeliveryEntry = z.infer<typeof pendingDeliveryEntrySchema>
export type PendingDeliveryPerson = z.infer<typeof pendingDeliveryPersonSchema>
export type PendingDeliveriesPage = z.infer<typeof pendingDeliveriesPageSchema>
export type DeliverySearch = z.infer<typeof deliverySearchSchema>
