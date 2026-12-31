import { z } from 'zod'

const uuid = z.string().uuid()

export const personnelDashboardQuerySchema = z.object({
  buildingId: uuid.optional(),
  floorId: uuid.optional(),
  organizationalUnitId: uuid.optional(),
  administrativeStatus: z.enum(['active', 'blocked', 'terminated']).optional(),
  accessSituation: z.enum(['without_access', 'partial', 'complete']).optional(),
})

export const mediaDashboardQuerySchema = z.object({
  mediaTypeId: uuid.optional(),
})

export const ticketDashboardQuerySchema = z.object({
  status: z
    .enum([
      'open',
      'in_progress',
      'paused',
      'resolved',
      'rejected',
      'cancelled',
    ])
    .optional(),
  type: z
    .enum([
      'creation',
      'modification',
      'termination',
      'block',
      'failure_report',
      'replacement',
      'assignment',
    ])
    .optional(),
  outcome: z
    .enum([
      'created',
      'updated',
      'blocked',
      'terminated',
      'repaired',
      'no_change',
      'replaced',
      'assigned',
    ])
    .optional(),
  activeAge: z.enum(['under_1d', '1_3d', '3_7d', 'over_7d']).optional(),
})

export type PersonnelDashboardFilters = z.infer<
  typeof personnelDashboardQuerySchema
>
export type MediaDashboardFilters = z.infer<typeof mediaDashboardQuerySchema>
export type TicketDashboardFilters = z.infer<typeof ticketDashboardQuerySchema>
