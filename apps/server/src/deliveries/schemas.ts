import { z } from 'zod'

import { paginationSchema } from '../http/pagination.js'
import { csvList } from '../http/query.js'

const assignmentOriginSchema = z.enum(['assignment', 'replacement'])

export const pendingDeliveriesQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(120).optional(),
  mediaTypeId: csvList(z.string().uuid()),
  origin: csvList(assignmentOriginSchema),
  step: csvList(z.enum(['program', 'responsiva', 'deliver'])),
  organizationalUnitId: csvList(z.string().uuid()),
  buildingId: csvList(z.string().uuid()),
  baseFloorId: csvList(z.string().uuid()),
})

export type PendingDeliveriesQuery = z.infer<
  typeof pendingDeliveriesQuerySchema
>
