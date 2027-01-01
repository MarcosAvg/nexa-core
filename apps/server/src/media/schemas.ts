import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'
import { csvList } from '../http/query.js'

const description = z.string().trim().max(500).nullable().optional()
const identifier = z.string().trim().min(1).max(200).nullable().optional()

const buildingIds = z.array(z.string().uuid()).max(200)
const floorIds = z.array(z.string().uuid()).max(2000)
const specialAccessIds = z.array(z.string().uuid()).max(2000)
const mediaColorSchema = z.enum([
  'slate',
  'blue',
  'emerald',
  'amber',
  'rose',
  'violet',
])

export const mediaTypeCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description,
  color: mediaColorSchema.default('slate'),
  buildingIds: buildingIds.default([]),
  floorIds: floorIds.optional(),
  specialAccessIds: specialAccessIds.optional(),
  requiresProgramming: z.boolean().default(false),
  requiresResponsiva: z.boolean().default(true),
  requiresIdentifier: z.boolean().default(false),
})

export const mediaTypeUpdateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  description,
  color: mediaColorSchema.optional(),
  isActive: z.boolean().optional(),
  buildingIds: buildingIds.optional(),
  floorIds: floorIds.optional(),
  specialAccessIds: specialAccessIds.optional(),
  requiresProgramming: z.boolean().optional(),
  requiresResponsiva: z.boolean().optional(),
  requiresIdentifier: z.boolean().optional(),
})

export const mediaCreateSchema = z.object({
  mediaTypeId: z.string().uuid(),
  identifier,
})

export const mediaUpdateSchema = z.object({
  mediaTypeId: z.string().uuid().optional(),
  identifier,
})

export const mediaListQuerySchema = paginationSchema.extend({
  status: csvList(
    z.enum(['available', 'assigned', 'delivered', 'blocked', 'retired']),
  ),
  mediaTypeId: csvList(z.string().uuid()),
  buildingId: csvList(z.string().uuid()),
  search: z.string().trim().max(120).optional(),
  organizationalUnitId: csvList(z.string().uuid()),
})

export const mediaLookupQuerySchema = z.object({
  identifier: z.string().trim().min(1).max(200),
  mediaTypeId: z.string().uuid(),
})

export const mediaCreateAndAssignSchema = mediaCreateSchema.extend({
  personId: z.string().uuid(),
})

export const assignSchema = z.object({ personId: z.string().uuid() })

export const failureReportSchema = z.object({
  description: z.string().trim().max(4000).nullable().optional(),
})

export const replaceMediaSchema = z.object({
  oldMediaId: z.string().uuid(),
  replacementMediaId: z.string().uuid(),
  oldMediaAction: z.enum(['return', 'retire']),
})

export const replacementRequestSchema = z.object({
  oldMediaId: z.string().uuid(),
  replacementMediaId: z.string().uuid().optional(),
  oldMediaAction: z.enum(['return', 'retire']).optional(),
  reason: z.enum(['damage', 'loss']).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
})

export const mediaAssignmentRequestSchema = z
  .object({
    mediaTypeId: z.string().uuid(),
    description: z.string().trim().max(2000).nullable().optional(),
  })
  .strict()

export type MediaTypeCreateInput = z.infer<typeof mediaTypeCreateSchema>
export type MediaTypeUpdateInput = z.infer<typeof mediaTypeUpdateSchema>
export type MediaCreateInput = z.infer<typeof mediaCreateSchema>
export type MediaUpdateInput = z.infer<typeof mediaUpdateSchema>
export type MediaListQuery = z.infer<typeof mediaListQuerySchema>
