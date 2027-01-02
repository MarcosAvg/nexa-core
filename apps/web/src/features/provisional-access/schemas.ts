import { z } from 'zod'

import { csvListParam } from '@/lib/search-params'

export const PROVISIONAL_STATUSES = [
  'without_media',
  'in_process',
  'pending_delivery',
  'delivered',
  'blocked',
] as const

const provisionalStatusSchema = z.enum(PROVISIONAL_STATUSES)
export type ProvisionalStatus = z.infer<typeof provisionalStatusSchema>

export const provisionalEntrySchema = z.object({
  id: z.string(),
  personId: z.string().nullable(),
  personName: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  employeeNumber: z.string().nullable(),
  organizationalUnitId: z.string(),
  organizationalUnitName: z.string(),
  buildingId: z.string(),
  buildingName: z.string(),
  floorId: z.string().nullable(),
  floorName: z.string().nullable(),
  mediaTypeId: z.string().nullable(),
  mediaTypeName: z.string().nullable(),
  reasonId: z.string(),
  reasonName: z.string(),
  comments: z.string().nullable(),
  statusAtRegistration: provisionalStatusSchema,
  passId: z.string().nullable(),
  recordedById: z.string(),
  recordedByName: z.string(),
  recordedAt: z.string(),
})
export type ProvisionalEntry = z.infer<typeof provisionalEntrySchema>

export const provisionalEntryPageSchema = z.object({
  items: z.array(provisionalEntrySchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
})
export type ProvisionalEntryPage = z.infer<typeof provisionalEntryPageSchema>

export const provisionalSearchSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  from: z.string().catch('').default(''),
  to: z.string().catch('').default(''),
  search: z.string().max(120).catch('').default(''),
  buildingId: csvListParam(z.string()),
  reasonId: csvListParam(z.string()),
  status: csvListParam(provisionalStatusSchema),
  organizationalUnitId: csvListParam(z.string()),
  personId: z.string().catch('').default(''),
  token: z.string().catch('').default(''),
})
export type ProvisionalSearch = z.infer<typeof provisionalSearchSchema>

const metricCountSchema = z.object({
  count: z.number(),
  percent: z.number(),
})

export const provisionalMetricsSchema = z.object({
  total: z.number(),
  uniquePeople: z.number(),
  averagePerPerson: z.number(),
  recurrent: z.number(),
  frequent: z.number(),
  distinctReasons: z.number(),
  topReason: z.object({ name: z.string(), count: z.number() }).nullable(),
  byReason: z.array(
    metricCountSchema.extend({
      reasonId: z.string(),
      reasonName: z.string(),
      people: z.number(),
    }),
  ),
  byBuilding: z.array(
    metricCountSchema.extend({
      id: z.string(),
      name: z.string(),
      people: z.number(),
    }),
  ),
  byUnit: z.array(
    metricCountSchema.extend({
      id: z.string(),
      name: z.string(),
      people: z.number(),
    }),
  ),
  byStatus: z.array(
    z.object({
      status: provisionalStatusSchema,
      count: z.number(),
      percent: z.number(),
    }),
  ),
  byOperator: z.array(
    z.object({ name: z.string(), count: z.number(), percent: z.number() }),
  ),
  trend: z.array(z.object({ date: z.string(), count: z.number() })),
  people: z.array(
    z.object({
      personId: z.string(),
      personName: z.string(),
      employeeNumber: z.string().nullable(),
      organizationalUnitName: z.string(),
      buildingName: z.string(),
      count: z.number(),
      reasons: z.array(z.object({ name: z.string(), count: z.number() })),
      firstAt: z.string(),
      lastAt: z.string(),
      latestStatus: provisionalStatusSchema,
      operators: z.array(z.string()),
    }),
  ),
})
export type ProvisionalMetrics = z.infer<typeof provisionalMetricsSchema>

export const provisionalReasonSchema = z.object({
  id: z.string(),
  name: z.string(),
  sortOrder: z.number().nullable(),
  isActive: z.boolean(),
})
export type ProvisionalReason = z.infer<typeof provisionalReasonSchema>

export const provisionalOptionsSchema = z.object({
  buildings: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      isActive: z.boolean(),
      referenceMediaTypeIds: z.array(z.string()),
      floors: z.array(
        z.object({ id: z.string(), name: z.string(), isActive: z.boolean() }),
      ),
    }),
  ),
  mediaTypes: z.array(
    z.object({ id: z.string(), name: z.string(), isActive: z.boolean() }),
  ),
  reasons: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      sortOrder: z.number().nullable(),
    }),
  ),
  organizationalUnits: z.array(z.object({ id: z.string(), name: z.string() })),
})
export type ProvisionalOptions = z.infer<typeof provisionalOptionsSchema>

export const temporaryPassSchema = z.object({
  id: z.string(),
  token: z.string(),
  personId: z.string(),
  personName: z.string(),
  personEmail: z.string().nullable(),
  employeeNumber: z.string().nullable(),
  organizationalUnitName: z.string(),
  buildingName: z.string(),
  mediaTypeId: z.string(),
  mediaTypeName: z.string(),
  reasonId: z.string(),
  reasonName: z.string(),
  createdById: z.string().nullable(),
  createdByName: z.string().nullable(),
  createdAt: z.string(),
})
export type TemporaryPass = z.infer<typeof temporaryPassSchema>

export const lookupPersonSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  employeeNumber: z.string().nullable(),
  organizationalUnitId: z.string(),
  organizationalUnitName: z.string(),
  buildingId: z.string(),
  baseFloorId: z.string(),
})
export type LookupPerson = z.infer<typeof lookupPersonSchema>

const visitVerificationFieldsSchema = z.object({
  visitorName: z.string().nullable().optional(),
  entity: z.string().nullable().optional(),
  reason: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  floor: z.string().nullable().optional(),
  date: z.string().nullable().optional(),
  time: z.string().nullable().optional(),
  folio: z.string().nullable().optional(),
  companions: z.number().nullable().optional(),
  registeredBy: z.string().nullable().optional(),
})
export type VisitVerificationFields = z.infer<
  typeof visitVerificationFieldsSchema
>

export const visitVerificationResultSchema = z.object({
  status: z.enum(['accepted', 'rejected', 'not_found', 'invalid_response']),
  fields: visitVerificationFieldsSchema,
  message: z.string().optional(),
})
export type VisitVerificationResult = z.infer<
  typeof visitVerificationResultSchema
>
