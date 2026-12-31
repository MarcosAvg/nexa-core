import { z } from 'zod'

export const personnelDashboardSchema = z.object({
  total: z.number(),
  byAdministrativeStatus: z.object({
    active: z.number(),
    blocked: z.number(),
    terminated: z.number(),
  }),
  byAccessSituation: z.object({
    withoutAccess: z.number(),
    partial: z.number(),
    complete: z.number(),
    inProcess: z.number(),
  }),
  byBuilding: z.array(
    z.object({
      buildingId: z.string(),
      buildingName: z.string(),
      total: z.number(),
      active: z.number(),
    }),
  ),
  byFloor: z.array(
    z.object({
      buildingId: z.string(),
      buildingName: z.string(),
      floorId: z.string(),
      floorName: z.string(),
      total: z.number(),
    }),
  ),
  byUnit: z.array(
    z.object({
      unitId: z.string(),
      unitName: z.string(),
      total: z.number(),
      active: z.number(),
    }),
  ),
  unitsByBuilding: z.array(
    z.object({
      buildingId: z.string(),
      buildingName: z.string(),
      units: z.array(
        z.object({
          unitId: z.string(),
          unitName: z.string(),
          total: z.number(),
        }),
      ),
    }),
  ),
})

const statusCountsSchema = z.object({
  available: z.number(),
  assigned: z.number(),
  delivered: z.number(),
  blocked: z.number(),
  retired: z.number(),
})

export const mediaDashboardSchema = z.object({
  stock: statusCountsSchema.extend({ total: z.number() }),
  byType: z.array(
    statusCountsSchema.extend({
      mediaTypeId: z.string(),
      name: z.string(),
      color: z.string().nullable(),
      total: z.number(),
      requiredPeople: z.number(),
      readyPeople: z.number(),
    }),
  ),
  pendingDeliveries: z.object({
    total: z.number(),
    pendingProgramming: z.number(),
    pendingResponsiva: z.number(),
  }),
})

export const ticketDashboardSchema = z.object({
  total: z.number(),
  byStatus: z.record(z.string(), z.number()),
  byType: z.record(z.string(), z.number()),
  byOutcome: z.record(z.string(), z.number()),
  avgResolutionSeconds: z.number().nullable(),
  avgActiveAgeSeconds: z.number().nullable(),
  active: z.object({
    open: z.number(),
    inProgress: z.number(),
    paused: z.number(),
    mine: z.number(),
    aging: z.object({
      underOneDay: z.number(),
      oneToThreeDays: z.number(),
      threeToSevenDays: z.number(),
      overSevenDays: z.number(),
    }),
  }),
})

export const dashboardSearchSchema = z.object({
  pBuilding: z.string().uuid().optional().catch(undefined),
  pFloor: z.string().uuid().optional().catch(undefined),
  pUnit: z.string().uuid().optional().catch(undefined),
  pStatus: z
    .enum(['active', 'blocked', 'terminated'])
    .optional()
    .catch(undefined),
  pAccess: z
    .enum(['without_access', 'partial', 'complete'])
    .optional()
    .catch(undefined),
  mType: z.string().uuid().optional().catch(undefined),
  tStatus: z
    .enum([
      'open',
      'in_progress',
      'paused',
      'resolved',
      'rejected',
      'cancelled',
    ])
    .optional()
    .catch(undefined),
  tType: z
    .enum([
      'creation',
      'modification',
      'termination',
      'block',
      'failure_report',
      'replacement',
      'assignment',
    ])
    .optional()
    .catch(undefined),
  tOutcome: z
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
    .optional()
    .catch(undefined),
  tAge: z
    .enum(['under_1d', '1_3d', '3_7d', 'over_7d'])
    .optional()
    .catch(undefined),
})

export const emptyDashboardFilters = dashboardSearchSchema.parse({})

export type DashboardSearch = z.infer<typeof dashboardSearchSchema>
export type PersonnelDashboard = z.infer<typeof personnelDashboardSchema>
export type MediaDashboard = z.infer<typeof mediaDashboardSchema>
export type TicketDashboard = z.infer<typeof ticketDashboardSchema>
