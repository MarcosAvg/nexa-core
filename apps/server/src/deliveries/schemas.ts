import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'

const assignmentOriginSchema = z.enum(['assignment', 'replacement'])

export const pendingDeliveriesQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(120).optional(),
  mediaTypeId: z.string().uuid().optional(),
  origin: assignmentOriginSchema.optional(),
})

export type PendingDeliveriesQuery = z.infer<
  typeof pendingDeliveriesQuerySchema
>
