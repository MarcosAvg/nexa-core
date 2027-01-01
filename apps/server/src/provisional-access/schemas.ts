import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'
import { csvList } from '../http/query.js'

export const PROVISIONAL_ACCESS_STATUSES = [
  'without_media',
  'in_process',
  'pending_delivery',
  'delivered',
  'blocked',
] as const

export type ProvisionalAccessStatus =
  (typeof PROVISIONAL_ACCESS_STATUSES)[number]

export const provisionalEntryListQuerySchema = paginationSchema.extend({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  buildingId: csvList(z.string().uuid()),
  reasonId: csvList(z.string().uuid()),
  status: csvList(z.enum(PROVISIONAL_ACCESS_STATUSES)),
  organizationalUnitId: csvList(z.string().uuid()),
  personId: z.string().uuid().optional(),
  search: z.string().trim().max(120).optional(),
})

export const provisionalEntryCreateSchema = z.object({
  personId: z.string().uuid(),
  buildingId: z.string().uuid(),
  reasonId: z.string().uuid(),
  comments: z.string().trim().max(1000).nullable().optional(),
})

export const provisionalEntryUpdateSchema = z.object({
  reasonId: z.string().uuid().optional(),
  comments: z.string().trim().max(1000).nullable().optional(),
})

export const temporaryPassCreateSchema = z.object({
  personId: z.string().uuid(),
  mediaTypeId: z.string().uuid(),
  reasonId: z.string().uuid(),
})

export const temporaryPassScanSchema = z.object({
  token: z.string().trim().min(1).max(512),
  buildingId: z.string().uuid(),
})

export const provisionalReasonCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  sortOrder: z.number().int().min(0).nullable().optional(),
  isActive: z.boolean().default(true),
})

export const provisionalReasonUpdateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  sortOrder: z.number().int().min(0).nullable().optional(),
  isActive: z.boolean().optional(),
})

export const provisionalPersonLookupSchema = z.object({
  search: z.string().trim().min(1).max(120),
  buildingId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

export type ProvisionalEntryListQuery = z.infer<
  typeof provisionalEntryListQuerySchema
>
export type ProvisionalEntryCreateInput = z.infer<
  typeof provisionalEntryCreateSchema
>
export type ProvisionalEntryUpdateInput = z.infer<
  typeof provisionalEntryUpdateSchema
>
export type TemporaryPassCreateInput = z.infer<typeof temporaryPassCreateSchema>
export type TemporaryPassScanInput = z.infer<typeof temporaryPassScanSchema>
export type ProvisionalReasonCreateInput = z.infer<
  typeof provisionalReasonCreateSchema
>
export type ProvisionalReasonUpdateInput = z.infer<
  typeof provisionalReasonUpdateSchema
>
export type ProvisionalPersonLookup = z.infer<
  typeof provisionalPersonLookupSchema
>

export const visitVerifySchema = z.object({
  folio: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/, 'Folio inválido'),
})
