import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'

const description = z.string().trim().max(500).nullable().optional()
const identifier = z.string().trim().min(1).max(200).nullable().optional()
const notes = z.string().trim().max(2000).nullable().optional()

const accessNodeIds = z.array(z.string().uuid()).max(200)

export const mediaTypeCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description,
  accessNodeIds: accessNodeIds.default([]),
})

export const mediaTypeUpdateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  description,
  isActive: z.boolean().optional(),
  accessNodeIds: accessNodeIds.optional(),
})

export const mediaCreateSchema = z.object({
  mediaTypeId: z.string().uuid(),
  identifier,
  notes,
})

export const mediaUpdateSchema = z.object({
  mediaTypeId: z.string().uuid().optional(),
  identifier,
  notes,
})

export const mediaListQuerySchema = paginationSchema.extend({
  status: z
    .enum(['available', 'assigned', 'delivered', 'blocked', 'retired'])
    .optional(),
  mediaTypeId: z.string().uuid().optional(),
  buildingNodeId: z.string().uuid().optional(),
})

export const assignSchema = z.object({ personId: z.string().uuid() })

export type MediaTypeCreateInput = z.infer<typeof mediaTypeCreateSchema>
export type MediaTypeUpdateInput = z.infer<typeof mediaTypeUpdateSchema>
export type MediaCreateInput = z.infer<typeof mediaCreateSchema>
export type MediaUpdateInput = z.infer<typeof mediaUpdateSchema>
export type MediaListQuery = z.infer<typeof mediaListQuerySchema>
